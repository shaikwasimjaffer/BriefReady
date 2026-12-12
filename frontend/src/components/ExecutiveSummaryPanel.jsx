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
      className="scroll-mt-20 divide-y divide-[#E5E7EB] rounded-xl border border-[#E5E7EB] bg-white shadow-2xs"
    >
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#4F4EC0]" aria-hidden="true" />
            <h2 id="executive-summary-heading" className="text-base font-semibold text-[#202939]">
              Executive Summary
            </h2>
          </div>
          <span className="rounded-md border border-[#E5E7EB] bg-[#F7F8FC] px-2.5 py-0.5 text-xs font-medium text-[#475467]">
            {analysis.resolvedProjectType} &bull; {analysis.projectTypeConfidence}
          </span>
        </div>

        <div className="mt-3 rounded-lg border border-[#7776D8]/30 bg-[#F0F0FF]/55 px-3.5 py-2.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#4F4EC0]">
            Project Objective
          </span>
          <p className="mt-1 text-sm font-semibold text-[#202939]">{objective}</p>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#202939]">{analysis.executiveSummary}</p>

        {analysis.projectTypeRationale && (
          <p className="mt-2 text-xs leading-relaxed text-[#475467]">{analysis.projectTypeRationale}</p>
        )}

        {counts && (
          <dl className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[#E5E7EB] pt-3">
            <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-[#DFF4E8]/70 px-2.5 py-1 text-xs">
              <dt className="font-medium text-emerald-900">Confirmed</dt>
              <dd className="font-semibold tabular-nums text-emerald-950">{counts.confirmed}</dd>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-[#FFF2D6]/80 px-2.5 py-1 text-xs">
              <dt className="font-medium text-amber-900">Unclear</dt>
              <dd className="font-semibold tabular-nums text-amber-950">{counts.unclear}</dd>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#F7F8FC] px-2.5 py-1 text-xs">
              <dt className="font-medium text-[#475467]">Missing</dt>
              <dd className="font-semibold tabular-nums text-[#202939]">{counts.missing}</dd>
            </div>
            <span className="text-xs text-[#475467]">
              +{analysis.missingInformationChecklist.length} project-type checklist decisions
            </span>
          </dl>
        )}
      </div>

      <div className="bg-[#F7F8FC]/60 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Quote className="h-4 w-4 text-[#4F4EC0]" aria-hidden="true" />
            <h3 id="original-request-heading" className="text-xs font-semibold uppercase tracking-wide text-[#475467]">
              Original Client Request (Verbatim Source Evidence)
            </h3>
          </div>
          {highlightedSpan && highlightedSpan.sourceStart != null && (
            <span className="rounded bg-[#F0F0FF] px-2 py-0.5 font-mono text-xs font-medium text-[#4F4EC0]">
              Highlight [{highlightedSpan.sourceStart}..{highlightedSpan.sourceEnd})
            </span>
          )}
        </div>

        <pre className="mt-2.5 whitespace-pre-wrap break-words rounded-lg border border-[#E5E7EB] bg-white p-3.5 font-sans text-sm leading-relaxed text-[#202939]">
          {renderHighlightedOriginalText(
            analysis.originalRequest,
            highlightedSpan?.sourceStart,
            highlightedSpan?.sourceEnd
          )}
        </pre>
        <p className="mt-2 text-xs text-[#475467]">
          Preserved verbatim as the canonical source of truth for deterministic quotation checks.
        </p>
      </div>
    </section>
  );
}
