import { useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { SAMPLE_JOB_POSTING_TO_CHECK } from "../sampleData.ts";
import type { JobPostingCheckResponse, PostingCheckStatus } from "../types.ts";

function CheckStatusBadge({ status }: { status: PostingCheckStatus }) {
  if (status === "ISSUE") {
    return (
      <span className="inline-flex items-center gap-1.5 font-bold text-red-700 whitespace-nowrap">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>ISSUE</span>
      </span>
    );
  }
  if (status === "SUGGESTION") {
    return (
      <span className="inline-flex items-center gap-1.5 font-bold text-amber-700 whitespace-nowrap">
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>SUGGESTION</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 font-bold text-green-700 whitespace-nowrap">
      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>OK</span>
    </span>
  );
}

export function JobPostingChecker() {
  const [postingText, setPostingText] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<JobPostingCheckResponse | null>(null);

  const canCheck = postingText.trim().length > 0 && !isChecking;

  const handleLoadSamplePosting = () => {
    setPostingText(SAMPLE_JOB_POSTING_TO_CHECK);
    setError(null);
    setResult(null);
  };

  const handleClear = () => {
    setPostingText("");
    setError(null);
    setResult(null);
  };

  const handleCheckPosting = async () => {
    if (!canCheck) return;

    setIsChecking(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/check-posting", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ posting: postingText }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(
          typeof payload?.error === "string"
            ? payload.error
            : "Unable to check job posting. Please try again."
        );
      }

      setResult(payload as JobPostingCheckResponse);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "An unexpected error occurred while checking the posting.";
      setError(message);
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <section aria-labelledby="check-posting-heading" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1
            id="check-posting-heading"
            className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
          >
            Check a job posting
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Checks based on Ontario Employment Standards Act job-posting rules (in force 1 January 2026, employers with 25+ employees), the Ontario Human Rights Code and AODA. Not legal advice.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleLoadSamplePosting}
            disabled={isChecking}
            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            Load sample posting
          </button>
          {postingText.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              disabled={isChecking}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor="job-posting"
          className="block text-sm font-semibold text-slate-900"
        >
          Job posting
        </label>
        <p id="job-posting-help" className="mt-1 text-xs text-slate-600">
          Paste the full fictional job posting text including pay, vacancy status, AI notice, requirements, and accommodation statement.
        </p>
        <textarea
          id="job-posting"
          rows={13}
          value={postingText}
          onChange={(e) => setPostingText(e.target.value)}
          aria-describedby="job-posting-help"
          placeholder="Paste fictional job posting text here..."
          className="mt-2 block min-h-[300px] w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
        />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={handleCheckPosting}
          disabled={!canCheck}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap shrink-0"
        >
          {isChecking && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          <span>{isChecking ? "Checking posting..." : "Check posting"}</span>
        </button>
        {!canCheck && !isChecking && (
          <span className="text-xs text-slate-600">
            Paste a job posting above to run checks.
          </span>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {isChecking && (
        <div
          aria-live="polite"
          className="space-y-4 rounded-lg border border-slate-200 bg-white p-6"
        >
          <p className="text-sm font-medium text-slate-700">
            Running pay range checks and Ontario posting compliance review...
          </p>
          <div className="space-y-3">
            <div className="h-14 w-full animate-pulse rounded bg-slate-100" />
            <div className="h-14 w-full animate-pulse rounded bg-slate-100" />
            <div className="h-14 w-full animate-pulse rounded bg-slate-100" />
          </div>
        </div>
      )}

      {result && !isChecking && (
        <div aria-live="polite" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-200 pb-3">
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              Posting check results
            </h2>
            <p className="text-sm font-semibold text-slate-800 tabular-nums">
              {result.issuesCount} {result.issuesCount === 1 ? "issue" : "issues"},{" "}
              {result.suggestionsCount}{" "}
              {result.suggestionsCount === 1 ? "suggestion" : "suggestions"}
            </p>
          </div>

          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
            {result.checks.map((item, idx) => (
              <li key={idx} className="space-y-2 p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <CheckStatusBadge status={item.result} />
                  <span className="text-sm font-bold text-slate-900">
                    {item.rule}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-slate-700">
                  {item.explanation}
                </p>

                <div className="text-xs leading-relaxed">
                  <span className="font-semibold text-slate-600">Quote: </span>
                  {item.quoteRemoved ? (
                    <span className="font-medium text-red-700">
                      {item.quote}
                    </span>
                  ) : item.quote === "Not found" ? (
                    <span className="italic text-slate-500">Not found</span>
                  ) : (
                    <span className="text-slate-800">{item.quote}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
