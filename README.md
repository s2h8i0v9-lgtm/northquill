# Northquill

**An AI hiring co-pilot that shows its evidence and leaves every decision to a human.**

Prototype built in Google AI Studio with Gemini. Synthetic data only. Not legal advice.

## The problem

A candidate asks why they were rejected. "The AI scored you 62 out of 100" is not an answer.
Recruiters need a record they can explain and defend. Candidates need to see that a person, not a black box, made the call.

## Principles

1. **Evidence over scores.** No numeric score and no ranking.
2. **A human decides, every time.** The AI suggests; it never rejects anyone.
3. **Exact rules live in code.** Judgement goes to the AI, and code checks the AI's quotes.

## Features

| Feature | What it does |
|---|---|
| Evidence review | Each job requirement is marked Met, Partly or Not shown, with the exact resume line quoted. Code checks that every quote exists in the resume. |
| Bias shield | Name, contact details and education are hidden before the AI reads the resume. A panel shows exactly what the AI saw. |
| Human decision | The AI suggests Advance, Hold or Reject with a reason. The reviewer chooses and must type a reason before saving. Overrides are flagged. |
| Audit log | Every decision is logged with timestamp, reviewer role, AI suggestion, human decision and reason. Exports to CSV. |
| Name-swap test | Re-runs the same resume with only the name changed and reports whether anything changed. |
| Ontario posting check | Checks a job posting for pay range, AI-use disclosure, existing-vacancy statement, "Canadian experience" requirements and protected-ground wording. Pay-range math runs in code; wording checks use the AI and quote the posting. |

## Non-goals

- No candidate score, ranking or automatic rejection.
- No real candidate data.
- No ATS integration or logins.

## How to run

**In Google AI Studio**
1. Open the app in Google AI Studio (Build mode).
2. The Gemini API key is stored as a secret in AI Studio, not in the code.

**Locally**
1. Install Node.js.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and set `GEMINI_API_KEY` to your own key.
4. Start the app with the dev script in `package.json` (usually `npm run dev`).

Never commit `.env` or any API key.

## Test summary (synthetic data)

Test plan T1 to T23, run in Google AI Studio.

| Area | Result |
|---|---|
| Evidence review (round 4a) | 7 of 7 tests passed; 0 invented quotes in 6 analyses |
| Name-swap test | 0 suggestion changes in 10 name swaps across 2 roles |
| Ontario posting check | 13 of 13 planted issues flagged; 2 of 2 planted suggestions; 0 false flags on a compliant control posting |

The name-swap test is a smoke test, not a bias audit. A real audit needs many more resumes, models and repeated runs.

## Known limits

- **KI-2:** requirement-level ratings varied in about 1 of 3 repeat runs of the same input. The final suggestion stayed the same in all 12 test results. Candidate fix: run each analysis 3 times and show the majority rating (3x the AI calls), deferred.
- **UI-6:** the posting check shows one row per rule, so several findings under the same rule are merged into one row.
- **L-4:** the AI's legal explanations can over-generalise. Findings are flags for human or legal review, not conclusions.
- **L-1:** job dates stay visible and can act as an age proxy.
- **L-3:** the audit log is stored in the browser only.

## Disclaimer

Northquill is a portfolio prototype. All job postings, resumes and names are fictional. It is not legal advice and is not intended for real hiring decisions.

Built in Google AI Studio with Gemini.
