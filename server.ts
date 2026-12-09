import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";
import type {
  AnalysisResult,
  DecisionOption,
  JobPostingCheckResponse,
  RequirementEvaluation,
  RequirementStatus,
} from "./src/types.ts";
import { applyBiasShield } from "./src/utils/biasShield.ts";
import {
  runPlainCodePostingChecks,
  verifyPostingQuotes,
} from "./src/utils/jobPostingChecks.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SYSTEM_INSTRUCTIONS = `You are an objective hiring review assistant supporting recruiters in Ontario, Canada.

Follow these strict rules:
1. Extract every numbered or bulleted requirement from the job description. Ignore "nice to have" items (such as "nice to have", "preferred", "bonus", "asset", or optional qualifications).
2. For each extracted requirement, decide "Met", "Partly", or "Not shown" using ONLY facts explicitly written in the resume.
3. evidence_quote MUST be copied word-for-word (exact character-for-character substring) from the resume. Do NOT wrap it in extra quotation marks unless those exact marks appear in the resume. If there is no evidence in the resume, write exactly "No evidence found". Never invent, combine, or paraphrase quotes.
4a. A skill that appears only in a skills list, with no work example, is "Not shown".
4b. If a requirement has a number (for example "6+ years") and the resume does not reach it, the status is "Not shown". Quote the text that shows the actual number.
4c. Prefer quoting a dated job entry over the summary. A claim found only in the summary is "Partly" at most.
5. Never give a numeric score, percentage, or ranking anywhere in your output.
6. Ignore name, age, gender, nationality, citizenship or immigration status, photos, address, marital or family status, graduation years, school prestige, country of education, and whether experience was gained in Canada. Never treat Canadian experience as a requirement.
7. Do not penalise career breaks or job changes.
8. Interview questions must target the gaps, relate only to ability to do the job, and never ask about personal characteristics. Provide exactly 3 questions.
9. Never mention or reason about where a person lives, where they worked or studied geographically, immigration status, or whether experience was gained in Canada.
10. suggestion_reason must be exactly one clear sentence summarizing the evidence against the job requirements without any numeric score or geographic/personal references.
11. Return valid JSON matching the requested schema only.`;

const POSTING_CHECK_SYSTEM_INSTRUCTIONS = `You are an Ontario job-posting compliance reviewer checking postings against Ontario Employment Standards Act job-posting rules, the Ontario Human Rights Code, and AODA.

Check ONLY these exact 5 rules and return exactly 5 items in the "checks" array (one for each rule, in order):
1. "AI disclosure": the posting states whether AI is used to screen, assess or select applicants. If it clearly discloses whether AI is used (even if it states AI is used or not used), result is "OK"; if missing or silent, result is "ISSUE".
2. "Vacancy": the posting states whether it is for an existing vacancy. If it states whether it is for an existing vacancy (or not an existing vacancy), result is "OK"; if missing or silent, result is "ISSUE".
3. "Canadian experience": the posting does not require Canadian work experience, Canadian education or credentials, or a Canadian network. If none is required, result is "OK" (quote relevant requirement or "Not found"); if Canadian experience, Canadian credentials/education, or a Canadian network is required or preferred, result is "ISSUE" and quote the offending phrase.
4. "Protected grounds": no wording that refers directly or indirectly to age, citizenship, place of origin, ethnic origin, race, sex, disability, family or marital status, religion or other Ontario Human Rights Code grounds (for example "young", "digital native", "native English speaker", "recent graduates only", "must be a citizen"). If any citizenship requirement or reference appears, result MUST be "ISSUE" and the explanation MUST include the exact phrase "allowed only in narrow cases - legal review needed". If no problematic wording appears, result is "OK" and quote is "Not found" (or neutral job-related phrase).
5. "Accommodation": the posting tells applicants that accommodation for disability is available during recruitment. If present, result is "OK"; if missing, result is "ISSUE".

Strict quoting rules:
- "quote" MUST be copied word-for-word (exact character-for-character substring) from the job posting, with NO extra quotation marks unless they appear in the posting.
- When something is missing (or no wording triggers the rule), write exactly "Not found" for "quote".
- Never invent or paraphrase quotes.
- Return valid JSON only matching the schema.`;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

function verifyAndSanitizeAnalysis(
  raw: unknown,
  redactedResumeText: string,
  hiddenCount: number
): AnalysisResult {
  const normalizedResume = redactedResumeText.replace(/\r\n/g, "\n");
  const data = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;

  const rawRequirements = Array.isArray(data.requirements) ? data.requirements : [];
  let inventedQuotesRemoved = 0;

  const requirements: RequirementEvaluation[] = rawRequirements.map((item) => {
    const row = (typeof item === "object" && item !== null ? item : {}) as Record<string, unknown>;
    const requirementText = typeof row.requirement === "string" ? row.requirement.trim() : "";
    let status: RequirementStatus =
      row.status === "Met" || row.status === "Partly" || row.status === "Not shown"
        ? row.status
        : "Not shown";
    const rawQuote = typeof row.evidence_quote === "string" ? row.evidence_quote.replace(/\r\n/g, "\n").trim() : "";

    if (/^no evidence found\.?$/i.test(rawQuote)) {
      return {
        requirement: requirementText,
        status: "Not shown",
        evidence_quote: "No evidence found",
        quoteRemoved: false,
      };
    }

    const existsInResume = rawQuote.length > 0 && normalizedResume.includes(rawQuote);

    if (!existsInResume) {
      inventedQuotesRemoved += 1;
      status = "Not shown";
      return {
        requirement: requirementText,
        status,
        evidence_quote: "Quote not found in resume - ignored",
        quoteRemoved: true,
      };
    }

    return {
      requirement: requirementText,
      status,
      evidence_quote: rawQuote,
      quoteRemoved: false,
    };
  });

  const suggestion: DecisionOption =
    data.suggestion === "Advance" || data.suggestion === "Hold" || data.suggestion === "Reject"
      ? data.suggestion
      : "Hold";

  const suggestion_reason =
    typeof data.suggestion_reason === "string" && data.suggestion_reason.trim().length > 0
      ? data.suggestion_reason.trim()
      : "Review the verified requirement matches above to make a hiring decision.";

  const rawQuestions = Array.isArray(data.interview_questions)
    ? data.interview_questions.filter((q): q is string => typeof q === "string" && q.trim().length > 0).map((q) => q.trim())
    : [];

  const fallbackQuestions = [
    "Can you walk through a recent project where you directly applied the core skills listed for this role?",
    "Which requirement in this role have you had less direct exposure to, and how have you approached similar learning curves?",
    "How would you prioritize your first 30 days in this position based on the responsibilities described?",
  ];

  const interview_questions: [string, string, string] = [
    rawQuestions[0] ?? fallbackQuestions[0],
    rawQuestions[1] ?? fallbackQuestions[1],
    rawQuestions[2] ?? fallbackQuestions[2],
  ];

  return {
    requirements,
    suggestion,
    suggestion_reason,
    interview_questions,
    inventedQuotesRemoved,
    redactedResume: redactedResumeText,
    hiddenCount,
  };
}

function extractHttpStatus(error: unknown): number {
  if (typeof error === "object" && error !== null) {
    const errObj = error as Record<string, unknown>;
    if (typeof errObj.status === "number" && (errObj.status === 429 || errObj.status === 503)) {
      return errObj.status;
    }
    if (typeof errObj.code === "number" && (errObj.code === 429 || errObj.code === 503)) {
      return errObj.code;
    }
  }
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes("429") || msg.toUpperCase().includes("RESOURCE_EXHAUSTED")) {
    return 429;
  }
  if (msg.includes("503") || msg.toUpperCase().includes("UNAVAILABLE")) {
    return 503;
  }
  return 500;
}

async function generateWithTemperatureZero(
  prompt: string,
  config: Record<string, unknown>
) {
  try {
    return await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes("temperature")) {
      const { temperature: _ignored, ...configWithoutTemp } = config;
      return await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: configWithoutTemp,
      });
    }
    throw err;
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "2mb" }));

  app.post("/api/analyze", async (req, res) => {
    try {
      const { jobDescription, resume, headerName } = req.body as {
        jobDescription?: string;
        resume?: string;
        headerName?: string;
      };

      if (typeof jobDescription !== "string" || jobDescription.trim().length === 0) {
        return res.status(400).json({ error: "Please enter a job description." });
      }
      if (typeof resume !== "string" || resume.trim().length === 0) {
        return res.status(400).json({ error: "Please enter a resume." });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: "Gemini API key is not configured. Please check your Settings > Secrets panel.",
        });
      }

      const customHeader =
        typeof headerName === "string" && headerName.trim().length > 0
          ? `Name: ${headerName.trim()}`
          : undefined;

      const { redactedText, hiddenCount } = applyBiasShield(resume, customHeader);

      const prompt = `JOB DESCRIPTION:\n${jobDescription}\n\nRESUME:\n${redactedText}`;

      const requestConfig = {
        systemInstruction: SYSTEM_INSTRUCTIONS,
        temperature: 0,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            requirements: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  requirement: {
                    type: Type.STRING,
                    description: "A required numbered or bulleted requirement extracted from the job description.",
                  },
                  status: {
                    type: Type.STRING,
                    enum: ["Met", "Partly", "Not shown"],
                    description: "Whether the requirement is Met, Partly met, or Not shown based solely on the resume.",
                  },
                  evidence_quote: {
                    type: Type.STRING,
                    description: "Exact word-for-word substring copied from the resume, or exactly 'No evidence found'.",
                  },
                },
                required: ["requirement", "status", "evidence_quote"],
              },
            },
            suggestion: {
              type: Type.STRING,
              enum: ["Advance", "Hold", "Reject"],
              description: "Suggested next step based strictly on requirement coverage.",
            },
            suggestion_reason: {
              type: Type.STRING,
              description: "One concise sentence explaining the suggestion without any numeric scores.",
            },
            interview_questions: {
              type: Type.ARRAY,
              items: {
                type: Type.STRING,
              },
              description: "Exactly three job-related interview questions targeting gaps.",
            },
          },
          required: ["requirements", "suggestion", "suggestion_reason", "interview_questions"],
        },
      };

      const response = await generateWithTemperatureZero(prompt, requestConfig);
      const text = (response.text ?? "").trim();
      if (!text) {
        return res.status(502).json({ error: "No analysis was returned by the model. Please try again." });
      }

      const parsed = JSON.parse(text);
      const verified = verifyAndSanitizeAnalysis(parsed, redactedText, hiddenCount);
      return res.json(verified);
    } catch (error: unknown) {
      console.error("Analyze error:", error);
      const status = extractHttpStatus(error);
      const message = error instanceof Error ? error.message : "Failed to analyze candidate.";
      return res.status(status).json({ error: message });
    }
  });

  app.post("/api/check-posting", async (req, res) => {
    try {
      const { posting } = req.body as { posting?: string };

      if (typeof posting !== "string" || posting.trim().length === 0) {
        return res.status(400).json({ error: "Please enter a job posting to check." });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: "Gemini API key is not configured. Please check your Settings > Secrets panel.",
        });
      }

      const codeChecks = runPlainCodePostingChecks(posting);

      const prompt = `JOB POSTING:\n${posting}`;
      const requestConfig = {
        systemInstruction: POSTING_CHECK_SYSTEM_INSTRUCTIONS,
        temperature: 0,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            checks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  rule: {
                    type: Type.STRING,
                    description: "Short rule name (AI disclosure, Vacancy, Canadian experience, Protected grounds, or Accommodation).",
                  },
                  result: {
                    type: Type.STRING,
                    enum: ["OK", "ISSUE"],
                  },
                  quote: {
                    type: Type.STRING,
                    description: "Word-for-word substring copied from the job posting, or 'Not found'.",
                  },
                  explanation: {
                    type: Type.STRING,
                    description: "Concise explanation of the finding.",
                  },
                },
                required: ["rule", "result", "quote", "explanation"],
              },
            },
          },
          required: ["checks"],
        },
      };

      const response = await generateWithTemperatureZero(prompt, requestConfig);
      const text = (response.text ?? "").trim();
      if (!text) {
        return res.status(502).json({ error: "No check results were returned by the model. Please try again." });
      }

      const parsed = JSON.parse(text) as { checks?: unknown };
      const aiChecks = verifyPostingQuotes(parsed.checks, posting);

      const allChecks = [...codeChecks, ...aiChecks];
      const issuesCount = allChecks.filter((c) => c.result === "ISSUE").length;
      const suggestionsCount = allChecks.filter((c) => c.result === "SUGGESTION").length;

      const payload: JobPostingCheckResponse = {
        checks: allChecks,
        issuesCount,
        suggestionsCount,
      };

      return res.json(payload);
    } catch (error: unknown) {
      console.error("Check posting error:", error);
      const status = extractHttpStatus(error);
      const message = error instanceof Error ? error.message : "Failed to check job posting.";
      return res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Northquill server listening on http://localhost:${PORT}`);
  });
}

startServer();
