import { Quote } from 'lucide-react';

function humanizeProjectTypeTokens(value = '') {
  return value
    .replace(/\bWEBSITE_WEB_APP\b/g, 'Website / Web Application')
    .replace(/\bMOBILE_APP\b/g, 'Mobile Application')
    .replace(/\bAPI_BACKEND_SERVICE\b/g, 'API / Backend Service');
}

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
      <mark className="rounded-xs bg-[#111111] px-1 py-0.5 font-medium text-[#FFFFFF]">
        {text.slice(highlightStart, highlightEnd)}
      </mark>
      {text.slice(highlightEnd)}
    </>
  );
}

export default function ExecutiveSummaryPanel({ analysis, counts, highlightedSpan, activeProject }) {
  const objective = analysis.brief?.projectObjective || 'To be confirmed.';
  const targetUsers = analysis.brief?.targetUsers || 'To be confirmed.';
  const executiveSummary = humanizeProjectTypeTokens(analysis.executiveSummary || '');
  const projectTypeRationale = humanizeProjectTypeTokens(analysis.projectTypeRationale || '');

  return (
    <section
      id="overview-section"
      aria-labelledby="executive-summary-heading"
      className="scroll-mt-20 space-y-6"
    >
      {/* User's original request block in the conversation */}
      <details id="original-client-message" className="scroll-mt-24 rounded-xl border border-[#E8E8E6] bg-[#FAFAFA] p-4 sm:p-5">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2"><Quote className="h-3.5 w-3.5 shrink-0 text-[#555555]" strokeWidth={1.75} aria-hidden="true" /><span className="text-sm font-medium text-[#222222]">Original client message</span><span className="truncate text-xs text-[#666666]">{(analysis.originalRequest || '').replace(/\s+/g, ' ').slice(0, 120)}{analysis.originalRequest?.length > 120 ? '…' : ''}</span></span>
          <span className="text-xs font-medium text-[#555555]">{highlightedSpan ? 'Quote selected · view source' : 'View full message'}</span>
        </summary>
        <pre className="mt-2.5 whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-[#111111]">
          {renderHighlightedOriginalText(
            analysis.originalRequest,
            highlightedSpan?.sourceStart,
            highlightedSpan?.sourceEnd
          )}
        </pre>
        <p className="mt-2 text-xs text-[#666666]">
          Saved word-for-word so every extracted requirement stays traceable to what the client wrote.
        </p>
      </details>

      {/* Assistant structured overview block */}
      <div className="space-y-4 border-b border-[#E2E6E7] pb-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#5F6870]">
            Project overview
          </span>
          <span className="rounded border border-[#E8E8E6] bg-[#FAFAFA] px-2 py-0.5 text-[11px] text-[#555555]">
            {analysis.resolvedProjectType}
          </span>
        </div>

        <div>
          <h2 id="executive-summary-heading" className="text-lg font-semibold tracking-tight text-[#17191B]">
            Project summary
          </h2>
          <p className="mt-2 max-w-4xl text-[15px] leading-6 text-[#303438]">{executiveSummary}</p>
          {projectTypeRationale && (
            <details className="mt-3 max-w-4xl text-sm text-[#5F6870]">
              <summary className="w-fit cursor-pointer rounded-sm font-medium hover:text-[#17191B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#326456]">
                How the project type was identified
              </summary>
              <p className="mt-2 leading-6">{projectTypeRationale}</p>
            </details>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 border-l-2 border-[#326456] pl-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-[#5F6870]">
              Project Objective
            </p>
            <p className="mt-1 text-sm font-medium text-[#111111]">{objective}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#5F6870]">
              {activeProject ? 'Saved Project / Target Audience' : 'Target Audience'}
            </p>
            <p className="mt-1 text-sm text-[#111111]">
              {activeProject ? `${activeProject.title} — ${targetUsers}` : targetUsers}
            </p>
          </div>
        </div>

        {counts && (
          <dl className="flex flex-wrap items-center gap-3 pt-1 text-xs">
            <div className="inline-flex items-center gap-1.5 rounded border border-[#111111] bg-[#111111] px-2.5 py-1 text-[#FFFFFF]">
              <span aria-hidden="true">&#9679;</span>
              <dt className="font-medium">Confirmed</dt>
              <dd className="font-mono font-semibold tabular-nums">{counts.confirmed}</dd>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded border border-[#D2D2CF] bg-[#F4F4F2] px-2.5 py-1 text-[#111111]">
              <span aria-hidden="true">&#9680;</span>
              <dt className="font-medium">Unclear</dt>
              <dd className="font-mono font-semibold tabular-nums">{counts.unclear}</dd>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded border border-dashed border-[#666666] bg-[#FFFFFF] px-2.5 py-1 text-[#555555]">
              <span aria-hidden="true">&#9675;</span>
              <dt className="font-medium">Missing</dt>
              <dd className="font-mono font-semibold tabular-nums text-[#111111]">{counts.missing}</dd>
            </div>
          </dl>
        )}
      </div>
    </section>
  );
}
