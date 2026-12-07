import { FileText, Quote } from 'lucide-react';

function renderHighlightedOriginalText(text, highlightStart, highlightEnd) {
  if (!text) return null;
  if (
    highlightStart == null ||
    highlightEnd == null ||
    highlightStart < 0 ||
    highlightEnd <= highlightStart ||
    highlightEnd > text.length
  ) {
    return text;
  }
  return (
    <>
      {text.slice(0, highlightStart)}
      <mark className="rounded bg-[#F0F0FF] px-0.5 font-medium text-[#4F4EC0] ring-1 ring-[#7776D8]/40">
        {text.slice(highlightStart, highlightEnd)}
      </mark>
      {text.slice(highlightEnd)}
    </>
  );
}

export default function ExecutiveSummaryPanel({ analysis, counts, highlightedSpan }) {
  const objective = analysis.brief?.projectObjective || 'To be confirmed.';

  return (
    <section
      id="overview-section"
      aria-labelledby="executive-summary-heading"
      className="rounded-xl border border-[#E5E7EB] bg-white shadow-2xs"
    >
      <div className="grid grid-cols-1 divide-y divide-[#E5E7EB] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        <div className="p-4 sm:p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#7776D8]" aria-hidden="true" />
              <h3 id="executive-summary-heading" className="text-sm font-semibold text-[#202939]">
                Executive Summary
              </h3>
            </div>
            <span className="rounded-md border border-[#E5E7EB] bg-[#F7F8FC] px-2 py-0.5 text-[11px] font-medium text-[#667085]">
              {analysis.resolvedProjectType} &bull; {analysis.projectTypeConfidence}
            </span>
          </div>

          <div className="mt-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FC]/60 px-3 py-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#667085]">
              Project Objective
            </span>
            <p className="mt-0.5 text-sm font-medium text-[#202939]">{objective}</p>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-[#202939]">{analysis.executiveSummary}</p>

          {analysis.projectTypeRationale && (
            <p className="mt-2 text-xs text-[#667085]">{analysis.projectTypeRationale}</p>
          )}

          {counts && (
            <dl className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[#E5E7EB] pt-3">
              <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-[#DFF4E8]/70 px-2.5 py-1 text-xs">
                <dt className="font-medium text-emerald-800">Confirmed</dt>
                <dd className="font-semibold tabular-nums text-emerald-950">{counts.confirmed}</dd>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-[#FFF2D6]/80 px-2.5 py-1 text-xs">
                <dt className="font-medium text-amber-800">Unclear</dt>
                <dd className="font-semibold tabular-nums text-amber-950">{counts.unclear}</dd>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#F7F8FC] px-2.5 py-1 text-xs">
                <dt className="font-medium text-[#667085]">Missing</dt>
                <dd className="font-semibold tabular-nums text-[#202939]">{counts.missing}</dd>
              </div>
              <span className="text-[11px] text-[#667085]">
                +{analysis.missingInformationChecklist.length} project-type checklist decisions
              </span>
            </dl>
          )}
        </div>

        <div className="p-4 sm:p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Quote className="h-4 w-4 text-[#7776D8]" aria-hidden="true" />
              <h3 id="original-request-heading" className="text-sm font-semibold text-[#202939]">
                Original Client Request
              </h3>
            </div>
            {highlightedSpan && highlightedSpan.sourceStart != null && (
              <span className="rounded bg-[#F0F0FF] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#4F4EC0]">
                Highlight [{highlightedSpan.sourceStart}..{highlightedSpan.sourceEnd})
              </span>
            )}
          </div>

          <pre className="mt-3 max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-[#E5E7EB] bg-[#F7F8FC] p-3 font-sans text-xs leading-relaxed text-[#202939]">
            {renderHighlightedOriginalText(
              analysis.originalRequest,
              highlightedSpan?.sourceStart,
              highlightedSpan?.sourceEnd
            )}
          </pre>
          <p className="mt-2 text-[11px] text-[#667085]">
            Preserved verbatim as the canonical source of truth for deterministic quotation checks.
          </p>
        </div>
      </div>
    </section>
  );
}
