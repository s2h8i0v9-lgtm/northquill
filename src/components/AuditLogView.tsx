import { useState } from "react";
import { Download, Trash2 } from "lucide-react";
import type { AuditLogEntry } from "../types.ts";

interface AuditLogViewProps {
  entries: AuditLogEntry[];
  onClearLog: () => void;
}

function escapeCsvCell(value: string): string {
  const needsQuotes = /[",\r\n]/.test(value);
  const escaped = value.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

function formatDisplayTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function AuditLogView({ entries, onClearLog }: AuditLogViewProps) {
  const [confirmingClear, setConfirmingClear] = useState(false);

  const handleExportCsv = () => {
    if (entries.length === 0) return;

    const headers = [
      "Timestamp",
      "Reviewer role",
      "Candidate ID",
      "AI suggestion",
      "Human decision",
      "Reason",
      "Override",
      "Decision notice due",
    ];

    const rows = entries.map((entry) => [
      formatDisplayTimestamp(entry.timestamp),
      entry.reviewerRole,
      entry.candidateId,
      entry.aiSuggestion,
      entry.humanDecision,
      entry.reason,
      entry.override,
      entry.decisionNoticeDue,
    ]);

    const csvLines = [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsvCell(cell)).join(","))
      .join("\r\n");

    const blob = new Blob([csvLines], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `northquill-audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleConfirmClear = () => {
    onClearLog();
    setConfirmingClear(false);
  };

  return (
    <section aria-labelledby="audit-log-heading" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1
            id="audit-log-heading"
            className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
          >
            Audit log
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Ontario employers must keep job-posting records for 3 years. This prototype stores fictional data in this browser only.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={entries.length === 0}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmingClear(true)}
            disabled={entries.length === 0 || confirmingClear}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear log</span>
          </button>
        </div>
      </div>

      {confirmingClear && (
        <div
          role="alertdialog"
          aria-labelledby="clear-confirm-text"
          className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          <p id="clear-confirm-text" className="font-medium">
            Clear all {entries.length} {entries.length === 1 ? "entry" : "entries"} from this browser&apos;s audit log?
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleConfirmClear}
              className="min-h-[38px] rounded-lg bg-red-700 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 whitespace-nowrap shrink-0"
            >
              Confirm clear
            </button>
            <button
              type="button"
              onClick={() => setConfirmingClear(false)}
              className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-800">No decisions logged yet.</p>
          <p className="mt-1 text-xs text-slate-600">
            Save a candidate review decision in &ldquo;Review a candidate&rdquo; to record an audit log entry.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                <th scope="col" className="px-4 py-3 whitespace-nowrap">
                  Timestamp
                </th>
                <th scope="col" className="px-4 py-3 whitespace-nowrap">
                  Reviewer role
                </th>
                <th scope="col" className="px-4 py-3 whitespace-nowrap">
                  Candidate ID
                </th>
                <th scope="col" className="px-4 py-3 whitespace-nowrap">
                  AI suggestion
                </th>
                <th scope="col" className="px-4 py-3 whitespace-nowrap">
                  Human decision
                </th>
                <th scope="col" className="min-w-[220px] px-4 py-3">
                  Reason
                </th>
                <th scope="col" className="px-4 py-3 whitespace-nowrap">
                  Override
                </th>
                <th scope="col" className="px-4 py-3 whitespace-nowrap">
                  Decision notice due
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {entries.map((entry) => (
                <tr key={entry.id} className="align-top hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                    {formatDisplayTimestamp(entry.timestamp)}
                  </td>
                  <td className="px-4 py-3 text-slate-800 whitespace-nowrap">
                    {entry.reviewerRole}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                    {entry.candidateId || "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-800 whitespace-nowrap">
                    {entry.aiSuggestion}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                    {entry.humanDecision}
                  </td>
                  <td className="px-4 py-3 leading-relaxed text-slate-800">
                    {entry.reason}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {entry.override === "Yes" ? (
                      <span className="font-semibold text-amber-700">Yes</span>
                    ) : (
                      <span className="text-slate-600">No</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                    {entry.decisionNoticeDue || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
