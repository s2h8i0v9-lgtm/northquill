import { CheckCircle2 } from "lucide-react";
import type { DecisionOption, ReviewerRole } from "../types.ts";

interface HumanDecisionPanelProps {
  aiSuggestion: DecisionOption;
  reviewerRole: ReviewerRole;
  selectedDecision: DecisionOption | null;
  reason: string;
  savedDecision: {
    decision: DecisionOption;
    reason: string;
  } | null;
  onChangeReviewerRole: (role: ReviewerRole) => void;
  onSelectDecision: (decision: DecisionOption) => void;
  onChangeReason: (reason: string) => void;
  onSaveDecision: () => void;
}

const DECISION_OPTIONS: DecisionOption[] = ["Advance", "Hold", "Reject"];
const REVIEWER_ROLES: ReviewerRole[] = ["Recruiter", "Hiring manager"];
const MIN_REASON_LENGTH = 10;

export function HumanDecisionPanel({
  aiSuggestion,
  reviewerRole,
  selectedDecision,
  reason,
  savedDecision,
  onChangeReviewerRole,
  onSelectDecision,
  onChangeReason,
  onSaveDecision,
}: HumanDecisionPanelProps) {
  const isSaved = savedDecision !== null;
  const trimmedReasonLength = reason.trim().length;
  const isSaveDisabled =
    isSaved || selectedDecision === null || trimmedReasonLength < MIN_REASON_LENGTH;

  const matchesAi =
    savedDecision !== null && savedDecision.decision === aiSuggestion;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSaveDisabled) {
      onSaveDecision();
    }
  };

  return (
    <section
      aria-labelledby="decision-heading"
      className="rounded-lg border border-slate-200 bg-white p-6"
    >
      <div className="border-b border-slate-200 pb-3">
        <h2
          id="decision-heading"
          className="text-lg font-bold tracking-tight text-slate-900"
        >
          Your decision
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          A human reviewer makes the final decision. Select an outcome and record your reason.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-5">
        <div className="max-w-xs">
          <label
            htmlFor="reviewer-role"
            className="block text-sm font-semibold text-slate-900"
          >
            Reviewer role
          </label>
          <select
            id="reviewer-role"
            value={reviewerRole}
            disabled={isSaved}
            onChange={(e) => onChangeReviewerRole(e.target.value as ReviewerRole)}
            className="mt-2 block min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
          >
            {REVIEWER_ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        </div>

        <fieldset disabled={isSaved}>
          <legend className="text-sm font-semibold text-slate-900">
            Decision <span className="text-red-700">*</span>
          </legend>
          <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {DECISION_OPTIONS.map((option) => {
              const isSelected = selectedDecision === option;
              return (
                <label
                  key={option}
                  className={`relative flex min-h-[44px] items-center gap-3 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-slate-900 ${
                    isSaved ? "cursor-not-allowed opacity-80" : "cursor-pointer"
                  } ${
                    isSelected
                      ? "border-slate-900 bg-slate-100 text-slate-900 ring-1 ring-slate-900"
                      : "border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="human-decision"
                    value={option}
                    checked={isSelected}
                    disabled={isSaved}
                    onChange={() => onSelectDecision(option)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 bg-white ${
                      isSelected ? "border-slate-900" : "border-slate-400"
                    }`}
                  >
                    {isSelected && (
                      <span className="h-2 w-2 rounded-full bg-slate-900" />
                    )}
                  </span>
                  <span className="whitespace-nowrap">{option}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label
              htmlFor="human-reason"
              className="block text-sm font-semibold text-slate-900"
            >
              Your reason <span className="text-red-700">*</span>
            </label>
            <span className="font-mono text-xs text-slate-600 tabular-nums">
              {trimmedReasonLength} / {MIN_REASON_LENGTH} min characters
            </span>
          </div>
          <textarea
            id="human-reason"
            rows={3}
            value={reason}
            disabled={isSaved}
            onChange={(e) => onChangeReason(e.target.value)}
            placeholder="Explain your decision based on the candidate's job-related qualifications..."
            aria-describedby="human-reason-help"
            className="mt-2 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600"
          />
          <p id="human-reason-help" className="mt-1.5 text-xs text-slate-600">
            Required: select a decision and enter at least 10 characters before saving.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={isSaveDisabled}
            className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap shrink-0"
          >
            {isSaved ? "Saved" : "Save decision"}
          </button>
        </div>
      </form>

      {savedDecision && (
        <div
          role="status"
          aria-live="polite"
          className="mt-5 rounded-lg border border-green-300 bg-green-50 p-4 text-sm text-green-900"
        >
          <div className="flex items-center gap-2 font-bold">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />
            <span>Decision saved</span>
          </div>
          <p className="mt-1.5 leading-relaxed">
            {matchesAi ? (
              <>
                Your decision (<strong>{savedDecision.decision}</strong>) matches the AI suggestion (
                <strong>{aiSuggestion}</strong>).
              </>
            ) : (
              <>
                Your decision (<strong>{savedDecision.decision}</strong>) overrides the AI suggestion (
                <strong>{aiSuggestion}</strong>).
              </>
            )}
          </p>
        </div>
      )}
    </section>
  );
}
