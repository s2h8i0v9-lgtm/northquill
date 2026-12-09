import { AlertTriangle, CheckCircle2, CircleSlash, MinusCircle } from "lucide-react";
import type { AnalysisResult, RequirementStatus } from "../types.ts";

interface AnalysisResultsProps {
  result: AnalysisResult;
}

function StatusCell({ status }: { status: RequirementStatus }) {
  if (status === "Met") {
    return (
      <span className="inline-flex items-center gap-1.5 font-semibold text-green-700 whitespace-nowrap">
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Met</span>
      </span>
    );
  }
  if (status === "Partly") {
    return (
      <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 whitespace-nowrap">
        <MinusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Partly</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600 whitespace-nowrap">
      <CircleSlash className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Not shown</span>
    </span>
  );
}

export function AnalysisResults({ result }: AnalysisResultsProps) {
  const removedCount = result.inventedQuotesRemoved;
  const warningText =
    removedCount === 1
      ? "1 invented quote removed"
      : `${removedCount} invented quotes removed`;

  return (
    <section aria-labelledby="results-heading" className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-200 pb-3">
        <h2
          id="results-heading"
          className="text-xl font-bold tracking-tight text-slate-900"
        >
          Requirement review
        </h2>
        <p className="text-xs font-medium text-slate-600 tabular-nums">
          {result.requirements.length}{" "}
          {result.requirements.length === 1 ? "requirement" : "requirements"} evaluated
        </p>
      </div>

      {removedCount > 0 && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>{warningText}</span>
        </div>
      )}

      {result.requirements.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
          No numbered or bulleted requirements were found in the job description.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                <th scope="col" className="w-[36%] px-4 py-3">
                  Requirement
                </th>
                <th scope="col" className="w-[14%] px-4 py-3 whitespace-nowrap">
                  Status
                </th>
                <th scope="col" className="w-[50%] px-4 py-3">
                  Evidence quote
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {result.requirements.map((item, idx) => {
                const isNotShownWithQuote =
                  item.status === "Not shown" &&
                  !item.quoteRemoved &&
                  item.evidence_quote !== "No evidence found" &&
                  item.evidence_quote.trim().length > 0;

                return (
                  <tr key={idx} className="align-top transition-colors hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-medium leading-relaxed text-slate-900">
                      {item.requirement}
                    </td>
                    <td className="px-4 py-3.5 leading-relaxed">
                      <StatusCell status={item.status} />
                    </td>
                    <td className="px-4 py-3.5 leading-relaxed">
                      {item.quoteRemoved ? (
                        <span className="font-medium text-red-700">
                          {item.evidence_quote}
                        </span>
                      ) : item.evidence_quote === "No evidence found" ? (
                        <span className="italic text-slate-500">
                          No evidence found
                        </span>
                      ) : isNotShownWithQuote ? (
                        <div className="space-y-1 text-slate-600">
                          <p>{item.evidence_quote}</p>
                          <p className="text-xs font-semibold text-slate-500">
                            Skills list only
                          </p>
                        </div>
                      ) : (
                        <span className="text-slate-800">
                          {item.evidence_quote}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-slate-100 px-4 py-3.5">
        <p className="text-xs font-semibold text-slate-600">Suggestion only</p>
        <p className="mt-1 text-sm font-medium leading-relaxed text-slate-900">
          AI suggestion: {result.suggestion} - {result.suggestion_reason}
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <h3 className="text-base font-bold text-slate-900">
          Interview questions
        </h3>
        <p className="mt-1 text-xs text-slate-600">
          Job-related questions focused on gaps or areas needing clarification.
        </p>
        <ol className="mt-4 space-y-3">
          {result.interview_questions.map((question, index) => (
            <li key={index} className="flex items-start gap-3 text-sm leading-relaxed text-slate-800">
              <span className="mt-0.5 font-mono text-xs font-medium text-slate-500 tabular-nums shrink-0">
                {index + 1}.
              </span>
              <span>{question}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
