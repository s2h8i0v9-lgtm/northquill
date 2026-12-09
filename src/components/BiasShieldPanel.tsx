import { useState } from "react";
import { ChevronDown, ChevronRight, ShieldCheck } from "lucide-react";

interface BiasShieldPanelProps {
  redactedText: string;
  hiddenCount: number;
  hasResume: boolean;
}

export function BiasShieldPanel({
  redactedText,
  hiddenCount,
  hasResume,
}: BiasShieldPanelProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="mt-4 rounded-lg border border-slate-200 bg-white">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="bias-shield-content"
        className="flex min-h-[44px] w-full items-center justify-between gap-4 px-4 py-2.5 text-left text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
      >
        <span className="inline-flex items-center gap-2">
          {isOpen ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
          )}
          <span>What the AI saw</span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 tabular-nums whitespace-nowrap shrink-0">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
          <span>
            Bias shield: {hiddenCount} {hiddenCount === 1 ? "item" : "items"} hidden
          </span>
        </span>
      </button>

      {isOpen && (
        <div
          id="bias-shield-content"
          className="border-t border-slate-200 bg-slate-50 px-4 py-3.5"
        >
          <p className="text-xs font-semibold text-slate-700 tabular-nums">
            Bias shield: {hiddenCount} {hiddenCount === 1 ? "item" : "items"} hidden
          </p>
          {hasResume ? (
            <pre className="mt-2.5 max-h-72 overflow-y-auto whitespace-pre-wrap rounded-md border border-slate-200 bg-white p-3.5 font-mono text-xs leading-relaxed text-slate-800">
              {redactedText}
            </pre>
          ) : (
            <p className="mt-2 text-xs text-slate-600">
              Enter a resume above to inspect the redacted text sent to the AI.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
