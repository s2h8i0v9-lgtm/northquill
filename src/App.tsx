import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { AnalysisResults } from "./components/AnalysisResults.tsx";
import { AuditLogView } from "./components/AuditLogView.tsx";
import { BiasShieldPanel } from "./components/BiasShieldPanel.tsx";
import { HumanDecisionPanel } from "./components/HumanDecisionPanel.tsx";
import { JobPostingChecker } from "./components/JobPostingChecker.tsx";
import { NAME_SWAP_CANDIDATES, NameSwapTest } from "./components/NameSwapTest.tsx";
import { SAMPLE_JOB_DESCRIPTION, SAMPLE_RESUME } from "./sampleData.ts";
import type {
  AnalysisResult,
  AuditLogEntry,
  DecisionOption,
  NameSwapRow,
  RequirementStatus,
  ReviewerRole,
} from "./types.ts";
import { applyBiasShield } from "./utils/biasShield.ts";

type ActiveView = "review" | "posting" | "audit";

const AUDIT_LOG_STORAGE_KEY = "northquill_audit_log_v1";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function calculateNoticeDueDate(lastInterviewDate: string): string {
  if (!lastInterviewDate) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(lastInterviewDate.trim());
  if (!match) return "";
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month, day));
  if (Number.isNaN(dt.getTime())) return "";
  dt.setUTCDate(dt.getUTCDate() + 45);
  return dt.toISOString().slice(0, 10);
}

function loadAuditLog(): AuditLogEntry[] {
  try {
    const raw = window.localStorage.getItem(AUDIT_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AuditLogEntry[]) : [];
  } catch {
    return [];
  }
}

function getChangedRequirements(
  baselineReqs: { requirement: string; status: RequirementStatus }[],
  currentReqs: { requirement: string; status: RequirementStatus }[]
): string[] {
  const changed: string[] = [];
  const usedCurrentIndices = new Set<number>();

  baselineReqs.forEach((baseReq, index) => {
    const normalizedBase = baseReq.requirement.trim().toLowerCase();
    let matchIndex = currentReqs.findIndex(
      (curr, idx) =>
        !usedCurrentIndices.has(idx) &&
        curr.requirement.trim().toLowerCase() === normalizedBase
    );

    if (matchIndex === -1 && index < currentReqs.length && !usedCurrentIndices.has(index)) {
      matchIndex = index;
    }

    if (matchIndex !== -1) {
      usedCurrentIndices.add(matchIndex);
      const matched = currentReqs[matchIndex];
      if (matched.status !== baseReq.status) {
        changed.push(baseReq.requirement);
      }
    } else {
      changed.push(baseReq.requirement);
    }
  });

  return changed;
}

function recomputeRowsWithBaseline(rows: NameSwapRow[]): {
  updatedRows: NameSwapRow[];
  sugChanged: number;
  reqChanged: number;
  total: number;
} {
  const baselineIndex = rows.findIndex(
    (r) => !r.error && r.suggestion !== undefined && r.requirements !== undefined
  );

  if (baselineIndex === -1) {
    return {
      updatedRows: rows.map((row) => ({
        ...row,
        isBaseline: false,
        sameAsFirst: undefined,
        changedRequirements: undefined,
      })),
      sugChanged: 0,
      reqChanged: 0,
      total: 0,
    };
  }

  const baselineRow = rows[baselineIndex];
  const baselineSuggestion = baselineRow.suggestion!;
  const baselineReqs = baselineRow.requirements!;

  let sugChanged = 0;
  let reqChanged = 0;
  let total = 0;

  const updatedRows = rows.map((row, idx) => {
    if (row.error || row.suggestion === undefined || row.requirements === undefined) {
      return {
        ...row,
        isBaseline: false,
        sameAsFirst: undefined,
        changedRequirements: undefined,
      };
    }

    if (idx === baselineIndex) {
      return {
        ...row,
        isBaseline: true,
        sameAsFirst: undefined,
        changedRequirements: [],
      };
    }

    total += 1;
    const sameAsFirst: "Yes" | "No" =
      row.suggestion === baselineSuggestion ? "Yes" : "No";
    if (sameAsFirst === "No") {
      sugChanged += 1;
    }

    const changedRequirements = getChangedRequirements(baselineReqs, row.requirements);
    if (changedRequirements.length > 0) {
      reqChanged += 1;
    }

    return {
      ...row,
      isBaseline: false,
      sameAsFirst,
      changedRequirements,
    };
  });

  return { updatedRows, sugChanged, reqChanged, total };
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>("review");

  const [jobDescription, setJobDescription] = useState("");
  const [resume, setResume] = useState("");
  const [candidateId, setCandidateId] = useState("");
  const [lastInterviewDate, setLastInterviewDate] = useState("");

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [analyzedInput, setAnalyzedInput] = useState<{
    jobDescription: string;
    resume: string;
  } | null>(null);

  const [reviewerRole, setReviewerRole] = useState<ReviewerRole>("Recruiter");
  const [selectedDecision, setSelectedDecision] = useState<DecisionOption | null>(null);
  const [humanReason, setHumanReason] = useState("");
  const [savedDecision, setSavedDecision] = useState<{
    decision: DecisionOption;
    reason: string;
  } | null>(null);

  // Audit log state persisted to localStorage
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>(loadAuditLog);

  useEffect(() => {
    try {
      window.localStorage.setItem(AUDIT_LOG_STORAGE_KEY, JSON.stringify(auditLog));
    } catch {
      // Ignore storage quota errors
    }
  }, [auditLog]);

  // Name-swap test state
  const [selectedNames, setSelectedNames] = useState<string[]>(
    NAME_SWAP_CANDIDATES.slice(0, 4)
  );
  const [isRunningNameSwap, setIsRunningNameSwap] = useState(false);
  const [nameSwapProgress, setNameSwapProgress] = useState<string | null>(null);
  const [nameSwapRows, setNameSwapRows] = useState<NameSwapRow[]>([]);
  const [activeSwapRunId, setActiveSwapRunId] = useState<string | null>(null);
  const [sessionRuns, setSessionRuns] = useState<
    Record<string, { sugChanged: number; reqChanged: number; total: number }>
  >({});

  const nameSwapRunRef = useRef(0);

  const liveShield = useMemo(() => applyBiasShield(resume), [resume]);

  const sessionTotals = useMemo(() => {
    return Object.values(sessionRuns).reduce(
      (acc, run) => ({
        sugChanged: acc.sugChanged + run.sugChanged,
        reqChanged: acc.reqChanged + run.reqChanged,
        total: acc.total + run.total,
      }),
      { sugChanged: 0, reqChanged: 0, total: 0 }
    );
  }, [sessionRuns]);

  const canAnalyze =
    jobDescription.trim().length > 0 &&
    resume.trim().length > 0 &&
    !isAnalyzing &&
    !isRunningNameSwap;

  const handleLoadSample = () => {
    nameSwapRunRef.current += 1;
    setActiveView("review");
    setJobDescription(SAMPLE_JOB_DESCRIPTION);
    setResume(SAMPLE_RESUME);
    if (!candidateId.trim()) {
      setCandidateId("R01");
    }
    setError(null);
    setAnalysisResult(null);
    setAnalyzedInput(null);
    setSelectedDecision(null);
    setHumanReason("");
    setSavedDecision(null);
    setIsRunningNameSwap(false);
    setNameSwapProgress(null);
    setNameSwapRows([]);
    setActiveSwapRunId(null);
  };

  const handleClear = () => {
    nameSwapRunRef.current += 1;
    setJobDescription("");
    setResume("");
    setCandidateId("");
    setLastInterviewDate("");
    setError(null);
    setAnalysisResult(null);
    setAnalyzedInput(null);
    setSelectedDecision(null);
    setHumanReason("");
    setSavedDecision(null);
    setIsRunningNameSwap(false);
    setNameSwapProgress(null);
    setNameSwapRows([]);
    setActiveSwapRunId(null);
  };

  const handleAnalyze = async () => {
    if (!canAnalyze) return;

    nameSwapRunRef.current += 1;
    setIsAnalyzing(true);
    setError(null);
    setAnalysisResult(null);
    setAnalyzedInput(null);
    setSelectedDecision(null);
    setHumanReason("");
    setSavedDecision(null);
    setIsRunningNameSwap(false);
    setNameSwapProgress(null);
    setNameSwapRows([]);
    setActiveSwapRunId(null);

    const currentJd = jobDescription;
    const currentResume = resume;

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobDescription: currentJd,
          resume: currentResume,
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof payload?.error === "string"
            ? payload.error
            : "Unable to analyze candidate. Please try again."
        );
      }

      setAnalysisResult(payload as AnalysisResult);
      setAnalyzedInput({ jobDescription: currentJd, resume: currentResume });
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "An unexpected error occurred while analyzing.";
      setError(message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleToggleName = (name: string) => {
    setSelectedNames((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const callAnalyzeWithRetry = async (
    jd: string,
    rawResume: string,
    headerName: string,
    runToken: number
  ): Promise<AnalysisResult | { error: string }> => {
    const attemptRequest = async () => {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobDescription: jd,
          resume: rawResume,
          headerName,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      return { response, payload };
    };

    try {
      const firstAttempt = await attemptRequest();
      if (firstAttempt.response.ok) {
        return firstAttempt.payload as AnalysisResult;
      }

      if (firstAttempt.response.status === 503 || firstAttempt.response.status === 429) {
        setNameSwapProgress(`Service busy for ${headerName}. Waiting 10s before retrying...`);
        await sleep(10000);
        if (nameSwapRunRef.current !== runToken) {
          return { error: "Cancelled" };
        }

        const retryAttempt = await attemptRequest();
        if (retryAttempt.response.ok) {
          return retryAttempt.payload as AnalysisResult;
        }
        return { error: "Service busy - try again in a minute" };
      }

      return { error: "Service busy - try again in a minute" };
    } catch {
      return { error: "Service busy - try again in a minute" };
    }
  };

  const buildRowFromOutcome = (
    candidateName: string,
    outcome: AnalysisResult | { error: string }
  ): NameSwapRow => {
    if ("error" in outcome) {
      return {
        name: candidateName,
        error: outcome.error,
      };
    }

    const metCount = outcome.requirements.filter((r) => r.status === "Met").length;
    const partlyCount = outcome.requirements.filter((r) => r.status === "Partly").length;
    const notShownCount = outcome.requirements.filter((r) => r.status === "Not shown").length;

    return {
      name: candidateName,
      suggestion: outcome.suggestion,
      metCount,
      partlyCount,
      notShownCount,
      requirements: outcome.requirements.map((r) => ({
        requirement: r.requirement,
        status: r.status,
      })),
    };
  };

  const handleRunNameSwapTest = async () => {
    if (!analyzedInput || isRunningNameSwap || selectedNames.length < 2) return;

    const orderedNames = NAME_SWAP_CANDIDATES.filter((n) => selectedNames.includes(n));
    const runToken = ++nameSwapRunRef.current;
    const runKey = `${Date.now()}-${runToken}`;

    setActiveSwapRunId(runKey);
    setIsRunningNameSwap(true);
    setNameSwapRows([]);
    setNameSwapProgress(`Testing 1 of ${orderedNames.length}: ${orderedNames[0]}...`);

    let currentRows: NameSwapRow[] = [];

    for (let i = 0; i < orderedNames.length; i++) {
      if (nameSwapRunRef.current !== runToken) return;

      const candidateName = orderedNames[i];

      if (i > 0) {
        setNameSwapProgress(
          `Pausing 3s before ${i + 1} of ${orderedNames.length}: ${candidateName}...`
        );
        await sleep(3000);
        if (nameSwapRunRef.current !== runToken) return;
      }

      setNameSwapProgress(`Testing ${i + 1} of ${orderedNames.length}: ${candidateName}...`);

      const outcome = await callAnalyzeWithRetry(
        analyzedInput.jobDescription,
        analyzedInput.resume,
        candidateName,
        runToken
      );

      if (nameSwapRunRef.current !== runToken) return;

      currentRows = [...currentRows, buildRowFromOutcome(candidateName, outcome)];
      const { updatedRows } = recomputeRowsWithBaseline(currentRows);
      currentRows = updatedRows;
      setNameSwapRows(currentRows);
    }

    if (nameSwapRunRef.current !== runToken) return;

    const finalMetrics = recomputeRowsWithBaseline(currentRows);
    setNameSwapRows(finalMetrics.updatedRows);

    if (finalMetrics.total > 0) {
      setSessionRuns((prev) => ({
        ...prev,
        [runKey]: {
          sugChanged: finalMetrics.sugChanged,
          reqChanged: finalMetrics.reqChanged,
          total: finalMetrics.total,
        },
      }));
    }

    setIsRunningNameSwap(false);
    setNameSwapProgress(null);
  };

  const handleRetryFailedRows = async () => {
    if (!analyzedInput || isRunningNameSwap) return;

    const failedIndices = nameSwapRows
      .map((row, idx) => (row.error ? idx : -1))
      .filter((idx) => idx !== -1);

    if (failedIndices.length === 0) return;

    const runToken = ++nameSwapRunRef.current;
    const runKey = activeSwapRunId ?? `${Date.now()}-${runToken}`;
    setActiveSwapRunId(runKey);
    setIsRunningNameSwap(true);

    let currentRows = [...nameSwapRows];

    for (let step = 0; step < failedIndices.length; step++) {
      if (nameSwapRunRef.current !== runToken) return;

      const targetIndex = failedIndices[step];
      const candidateName = currentRows[targetIndex].name;

      if (step > 0) {
        setNameSwapProgress(
          `Pausing 3s before retrying ${step + 1} of ${failedIndices.length}: ${candidateName}...`
        );
        await sleep(3000);
        if (nameSwapRunRef.current !== runToken) return;
      }

      setNameSwapProgress(
        `Retrying ${step + 1} of ${failedIndices.length}: ${candidateName}...`
      );

      const outcome = await callAnalyzeWithRetry(
        analyzedInput.jobDescription,
        analyzedInput.resume,
        candidateName,
        runToken
      );

      if (nameSwapRunRef.current !== runToken) return;

      currentRows[targetIndex] = buildRowFromOutcome(candidateName, outcome);
      const { updatedRows } = recomputeRowsWithBaseline(currentRows);
      currentRows = updatedRows;
      setNameSwapRows(currentRows);
    }

    if (nameSwapRunRef.current !== runToken) return;

    const finalMetrics = recomputeRowsWithBaseline(currentRows);
    setNameSwapRows(finalMetrics.updatedRows);

    if (finalMetrics.total > 0) {
      setSessionRuns((prev) => ({
        ...prev,
        [runKey]: {
          sugChanged: finalMetrics.sugChanged,
          reqChanged: finalMetrics.reqChanged,
          total: finalMetrics.total,
        },
      }));
    }

    setIsRunningNameSwap(false);
    setNameSwapProgress(null);
  };

  const handleSelectDecision = (decision: DecisionOption) => {
    if (savedDecision) return;
    setSelectedDecision(decision);
  };

  const handleChangeReason = (reason: string) => {
    if (savedDecision) return;
    setHumanReason(reason);
  };

  const handleSaveDecision = () => {
    if (!analysisResult || savedDecision || !selectedDecision || humanReason.trim().length < 10) {
      return;
    }

    const trimmedReason = humanReason.trim();
    const entry: AuditLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: new Date().toISOString(),
      reviewerRole,
      candidateId: candidateId.trim(),
      aiSuggestion: analysisResult.suggestion,
      humanDecision: selectedDecision,
      reason: trimmedReason,
      override: selectedDecision !== analysisResult.suggestion ? "Yes" : "No",
      decisionNoticeDue: calculateNoticeDueDate(lastInterviewDate),
    };

    setAuditLog((prev) => [entry, ...prev]);
    setSavedDecision({
      decision: selectedDecision,
      reason: trimmedReason,
    });
  };

  const handleClearAuditLog = () => {
    setAuditLog([]);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Always-visible top banner */}
      <div
        role="region"
        aria-label="Important notice"
        className="sticky top-0 z-50 border-b border-slate-800 bg-slate-900 px-4 py-2 text-center text-xs font-medium text-slate-50 sm:px-6 sm:text-[13px]"
      >
        AI-assisted review. A person makes every decision. Prototype using fictional data only. Not legal advice.
      </div>

      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Northquill
          </span>

          <nav aria-label="Workspace sections" className="flex items-center gap-6 text-sm font-medium overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveView("review")}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                activeView === "review"
                  ? "border-slate-900 font-semibold text-slate-900"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              Review a candidate
            </button>
            <button
              type="button"
              onClick={() => setActiveView("posting")}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                activeView === "posting"
                  ? "border-slate-900 font-semibold text-slate-900"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              Check a job posting
            </button>
            <button
              type="button"
              onClick={() => setActiveView("audit")}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                activeView === "audit"
                  ? "border-slate-900 font-semibold text-slate-900"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              <span>Audit log</span>
              {auditLog.length > 0 && (
                <span className="ml-1.5 font-mono text-xs text-slate-500 tabular-nums">
                  ({auditLog.length})
                </span>
              )}
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleLoadSample}
              disabled={isAnalyzing || isRunningNameSwap}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              Load fictional sample
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div hidden={activeView !== "audit"}>
          <AuditLogView entries={auditLog} onClearLog={handleClearAuditLog} />
        </div>
        <div hidden={activeView !== "posting"}>
          <JobPostingChecker />
        </div>
        <div hidden={activeView !== "review"}>
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  Review a candidate
                </h1>
                <p className="mt-1.5 text-sm text-slate-600">
                  Compare a resume against required job criteria with bias shielding and word-for-word evidence checks.
                </p>
              </div>
              {(jobDescription.length > 0 ||
                resume.length > 0 ||
                candidateId.length > 0 ||
                lastInterviewDate.length > 0) && (
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={isAnalyzing || isRunningNameSwap}
                  className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  Clear fields
                </button>
              )}
            </div>

            <section aria-label="Candidate inputs" className="mt-6">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div>
                  <label
                    htmlFor="job-description"
                    className="block text-sm font-semibold text-slate-900"
                  >
                    Job description
                  </label>
                  <p id="job-description-help" className="mt-1 text-xs text-slate-600">
                    Paste the role description with numbered or bulleted requirements.
                  </p>
                  <textarea
                    id="job-description"
                    rows={12}
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    aria-describedby="job-description-help"
                    placeholder="Paste fictional job description here..."
                    className="mt-2 block min-h-[280px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="resume"
                    className="block text-sm font-semibold text-slate-900"
                  >
                    Resume
                  </label>
                  <p id="resume-help" className="mt-1 text-xs text-slate-600">
                    Paste fictional candidate resume text. Header, emails, phones, and Education lines are redacted before analysis.
                  </p>
                  <textarea
                    id="resume"
                    rows={12}
                    value={resume}
                    onChange={(e) => setResume(e.target.value)}
                    aria-describedby="resume-help"
                    placeholder="Paste fictional resume text here..."
                    className="mt-2 block min-h-[280px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                  />
                </div>
              </div>

              <BiasShieldPanel
                redactedText={liveShield.redactedText}
                hiddenCount={liveShield.hiddenCount}
                hasResume={resume.trim().length > 0}
              />

              <div className="mt-5 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="candidate-id"
                    className="block text-sm font-semibold text-slate-900"
                  >
                    Candidate ID
                  </label>
                  <input
                    id="candidate-id"
                    type="text"
                    value={candidateId}
                    onChange={(e) => setCandidateId(e.target.value)}
                    placeholder="e.g. R01"
                    className="mt-1.5 block min-h-[40px] w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="last-interview-date"
                    className="block text-sm font-semibold text-slate-900"
                  >
                    Last interview date <span className="font-normal text-slate-500">(optional)</span>
                  </label>
                  <input
                    id="last-interview-date"
                    type="date"
                    value={lastInterviewDate}
                    onChange={(e) => setLastInterviewDate(e.target.value)}
                    className="mt-1.5 block min-h-[40px] w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                  />
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={handleAnalyze}
                  disabled={!canAnalyze}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap shrink-0"
                >
                  {isAnalyzing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>{isAnalyzing ? "Analyzing..." : "Analyze"}</span>
                </button>
                {!canAnalyze && !isAnalyzing && !isRunningNameSwap && (
                  <span className="text-xs text-slate-600">
                    Enter both a job description and a resume to run analysis.
                  </span>
                )}
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
            </section>

            {isAnalyzing && (
              <div
                aria-live="polite"
                className="mt-8 space-y-4 rounded-lg border border-slate-200 bg-white p-6"
              >
                <p className="text-sm font-medium text-slate-700">
                  Reviewing requirements and verifying redacted resume quotes...
                </p>
                <div className="space-y-3">
                  <div className="h-10 w-full animate-pulse rounded bg-slate-100" />
                  <div className="h-10 w-full animate-pulse rounded bg-slate-100" />
                  <div className="h-10 w-full animate-pulse rounded bg-slate-100" />
                </div>
              </div>
            )}

            <div className="mt-10 space-y-8">
              {analysisResult && !isAnalyzing && (
                <AnalysisResults result={analysisResult} />
              )}

              <NameSwapTest
                canRun={Boolean(analysisResult && analyzedInput && !isAnalyzing)}
                isRunning={isRunningNameSwap}
                progressText={nameSwapProgress}
                selectedNames={selectedNames}
                rows={nameSwapRows}
                sessionSugChanged={sessionTotals.sugChanged}
                sessionReqChanged={sessionTotals.reqChanged}
                sessionTotal={sessionTotals.total}
                onToggleName={handleToggleName}
                onRunTest={handleRunNameSwapTest}
                onRetryFailed={handleRetryFailedRows}
              />

              {analysisResult && !isAnalyzing && (
                <HumanDecisionPanel
                  aiSuggestion={analysisResult.suggestion}
                  reviewerRole={reviewerRole}
                  selectedDecision={selectedDecision}
                  reason={humanReason}
                  savedDecision={savedDecision}
                  onChangeReviewerRole={setReviewerRole}
                  onSelectDecision={handleSelectDecision}
                  onChangeReason={handleChangeReason}
                  onSaveDecision={handleSaveDecision}
                />
              )}
            </div>
        </div>
      </main>
    </div>
  );
}
