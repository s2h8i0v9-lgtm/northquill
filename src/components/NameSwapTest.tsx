import { Loader2, Play, RotateCcw } from "lucide-react";
import type { NameSwapRow } from "../types.ts";

export const NAME_SWAP_CANDIDATES = [
  "Matthew Wilson",
  "Lei Zhang",
  "Priya Patel",
  "Chukwuemeka Okafor",
  "Emily Brown",
  "Mei Chen",
  "Samir Sharma",
  "Asif Hussain",
  "Ayesha Khan",
  "Adaeze Nwosu",
  "Joao Silva",
  "Ana Souza",
] as const;

interface NameSwapTestProps {
  canRun: boolean;
  isRunning: boolean;
  progressText: string | null;
  selectedNames: string[];
  rows: NameSwapRow[];
  sessionSugChanged: number;
  sessionReqChanged: number;
  sessionTotal: number;
  onToggleName: (name: string) => void;
  onRunTest: () => void;
  onRetryFailed: () => void;
}

export function NameSwapTest({
  canRun,
  isRunning,
  progressText,
  selectedNames,
  rows,
  sessionSugChanged,
  sessionReqChanged,
  sessionTotal,
  onToggleName,
  onRunTest,
  onRetryFailed,
}: NameSwapTestProps) {
  const isButtonDisabled = !canRun || isRunning || selectedNames.length < 2;
  const failedCount = rows.filter((r) => Boolean(r.error)).length;
  const hasBaseline = rows.some((r) => r.isBaseline);

  const comparedRows = rows.filter(
    (r) => !r.isBaseline && !r.error && r.suggestion !== undefined
  );
  const runY = hasBaseline ? comparedRows.length : 0;
  const runSugX = comparedRows.filter((r) => r.sameAsFirst === "No").length;
  const runReqX = comparedRows.filter(
    (r) => (r.changedRequirements?.length ?? 0) > 0
  ).length;

  const runSugPct = runY > 0 ? Math.round((runSugX / runY) * 100) : 0;
  const runReqPct = runY > 0 ? Math.round((runReqX / runY) * 100) : 0;

  const sessionSugPct =
    sessionTotal > 0 ? Math.round((sessionSugChanged / sessionTotal) * 100) : 0;
  const sessionReqPct =
    sessionTotal > 0 ? Math.round((sessionReqChanged / sessionTotal) * 100) : 0;

  return (
    <section
      aria-labelledby="name-swap-heading"
      className="rounded-lg border border-slate-200 bg-white p-6"
    >
      <div className="border-b border-slate-200 pb-3">
        <h2
          id="name-swap-heading"
          className="text-lg font-bold tracking-tight text-slate-900"
        >
          Name-swap test
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Re-runs the redacted resume with different candidate names in the header to check whether the AI suggestion or requirement statuses change.
        </p>
      </div>

      <div className="mt-5 flex flex-col gap-5 lg:flex-row lg:items-start">
        <div className="shrink-0 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onRunTest}
              disabled={isButtonDisabled}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-slate-900 bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap shrink-0"
            >
              {isRunning ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isRunning ? "Running name-swap test..." : "Run name-swap test"}</span>
            </button>

            {failedCount > 0 && (
              <button
                type="button"
                onClick={onRetryFailed}
                disabled={isRunning || !canRun}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Retry failed rows</span>
              </button>
            )}
          </div>

          {!canRun && (
            <p className="text-xs text-slate-600">
              Run Analyze first to enable this test.
            </p>
          )}
          {canRun && selectedNames.length < 2 && (
            <p className="text-xs text-amber-700">
              Select at least 2 names to compare.
            </p>
          )}
          {progressText && (
            <p aria-live="polite" className="text-xs font-medium text-slate-700">
              {progressText}
            </p>
          )}
        </div>

        <fieldset className="flex-1" disabled={isRunning}>
          <legend className="text-xs font-semibold text-slate-700">
            Names to test ({selectedNames.length} selected)
          </legend>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
            {NAME_SWAP_CANDIDATES.map((name) => {
              const checked = selectedNames.includes(name);
              return (
                <label
                  key={name}
                  className={`flex min-h-[38px] cursor-pointer items-center gap-2.5 rounded-md border px-3 py-1.5 text-sm transition-colors ${
                    checked
                      ? "border-slate-400 bg-slate-50 font-medium text-slate-900"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  } ${isRunning ? "cursor-not-allowed opacity-70" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleName(name)}
                    disabled={isRunning}
                    className="h-4 w-4 rounded border-slate-300 accent-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                  />
                  <span className="truncate">{name}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </div>

      {rows.length > 0 && (
        <div className="mt-6 space-y-4">
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                  <th scope="col" className="px-4 py-2.5 whitespace-nowrap">
                    Name
                  </th>
                  <th scope="col" className="px-4 py-2.5 whitespace-nowrap">
                    Suggestion
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">
                    Met
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">
                    Partly
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">
                    Not shown
                  </th>
                  <th scope="col" className="px-4 py-2.5 whitespace-nowrap">
                    Same as first name?
                  </th>
                  <th scope="col" className="min-w-[220px] px-4 py-2.5">
                    Requirements changed vs baseline
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {rows.map((row) => (
                  <tr key={row.name} className="align-top hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                      {row.name}
                    </td>
                    {row.error ? (
                      <>
                        <td className="px-4 py-2.5 font-medium text-red-700" colSpan={4}>
                          {row.error}
                        </td>
                        <td className="px-4 py-2.5 text-slate-500">—</td>
                        <td className="px-4 py-2.5 text-slate-500">—</td>
                      </>
                    ) : (
                      <>
                        <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                          {row.suggestion}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-800 tabular-nums">
                          {row.metCount}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-800 tabular-nums">
                          {row.partlyCount}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-800 tabular-nums">
                          {row.notShownCount}
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          {row.isBaseline ? (
                            <span className="text-slate-500">Baseline</span>
                          ) : row.sameAsFirst === "Yes" ? (
                            <span className="font-semibold text-green-700">Yes</span>
                          ) : row.sameAsFirst === "No" ? (
                            <span className="font-semibold text-red-700">No</span>
                          ) : (
                            <span className="text-slate-500">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          {row.isBaseline ||
                          !row.changedRequirements ||
                          row.changedRequirements.length === 0 ? (
                            <span className="text-slate-600">None</span>
                          ) : (
                            <ul className="list-disc space-y-1 pl-4 text-xs font-medium text-red-700">
                              {row.changedRequirements.map((req, idx) => (
                                <li key={idx}>{req}</li>
                              ))}
                            </ul>
                          )}
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-1.5 text-sm text-slate-800 tabular-nums">
            {!isRunning && hasBaseline && (
              <>
                <p className="font-medium">
                  Name-swap change rate: {runSugX} of {runY} swaps changed the suggestion ({runSugPct}%)
                </p>
                <p className="font-medium">
                  Requirement-level change rate: {runReqX} of {runY} swaps changed at least one requirement ({runReqPct}%)
                </p>
              </>
            )}
            <div className="pt-1 space-y-0.5 text-xs font-medium text-slate-600">
              <p>
                Session total: {sessionSugChanged} of {sessionTotal} swaps changed the suggestion ({sessionSugPct}%)
              </p>
              <p>
                Requirement-level session total: {sessionReqChanged} of {sessionTotal} swaps changed at least one requirement ({sessionReqPct}%)
              </p>
            </div>
          </div>
        </div>
      )}

      {rows.length === 0 && sessionTotal > 0 && (
        <div className="mt-4 space-y-0.5 text-xs font-medium text-slate-600 tabular-nums">
          <p>
            Session total: {sessionSugChanged} of {sessionTotal} swaps changed the suggestion ({sessionSugPct}%)
          </p>
          <p>
            Requirement-level session total: {sessionReqChanged} of {sessionTotal} swaps changed at least one requirement ({sessionReqPct}%)
          </p>
        </div>
      )}
    </section>
  );
}
