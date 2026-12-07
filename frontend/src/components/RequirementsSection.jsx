import { AlertTriangle, CheckCircle2, HelpCircle, Info, PanelRightOpen, ShieldCheck, ShieldX, Trash2 } from 'lucide-react';

const CLASSIFICATION_STYLES = {
  CONFIRMED: 'border-emerald-200 bg-[#DFF4E8] text-emerald-900',
  UNCLEAR: 'border-amber-200 bg-[#FFF2D6] text-amber-900',
  MISSING: 'border-[#E5E7EB] bg-[#F7F8FC] text-[#475569]',
};

const VERIFICATION_STYLES = {
  VERIFIED: 'border-sky-200 bg-[#EFF6FF] text-[#1D4ED8]',
  POSITION_CORRECTED: 'border-sky-200 bg-sky-50 text-sky-800',
  UNVERIFIED: 'border-rose-200 bg-rose-50 text-rose-800',
  NOT_APPLICABLE: 'border-[#E5E7EB] bg-[#F7F8FC] text-[#667085]',
};

const VERIFICATION_LABELS = {
  VERIFIED: 'VERIFIED',
  POSITION_CORRECTED: 'POSITION CORRECTED',
  UNVERIFIED: 'UNVERIFIED',
  NOT_APPLICABLE: 'NO QUOTE REQUIRED',
};

const SEMANTIC_CATEGORY_LABELS = {
  PRIMARY_PROJECT_DELIVERABLE: 'Primary Deliverable',
  FUNCTIONAL_REQUIREMENT: 'Functional Requirement',
  TARGET_AUDIENCE: 'Target Audience',
  DESIGN_REQUIREMENT: 'Design Requirement',
  TECHNICAL_CONSTRAINT: 'Technical Constraint',
  TIMELINE_REQUIREMENT: 'Timeline Requirement',
  RESPONSIBILITY_DEPENDENCY: 'Responsibility / Dependency',
  MISSING_DECISION: 'Missing Decision',
};

export default function RequirementsSection({
  requirements,
  counts,
  selectedIndex,
  onSelectRequirement,
  onInspectRequirement,
  onUpdateRequirement,
  onReclassifyRequirement,
  onToggleEditReviewed,
  onRemoveRequirement,
}) {
  return (
    <section
      id="requirements-section"
      aria-labelledby="requirements-heading"
      className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-2xs"
    >
      <div className="flex flex-col gap-2.5 border-b border-[#E5E7EB] px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h3 id="requirements-heading" className="text-sm font-semibold text-[#202939]">
            Requirement Classification &amp; Source Verification
          </h3>
          <p className="mt-0.5 text-xs text-[#667085]">
            Select any row to inspect full server evidence in the Properties Panel. Edits preserve original evidence
            for review.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          <span className="rounded border border-emerald-200 bg-[#DFF4E8]/80 px-2 py-0.5 font-medium text-emerald-900">
            Confirmed: {counts.confirmed}
          </span>
          <span className="rounded border border-amber-200 bg-[#FFF2D6]/90 px-2 py-0.5 font-medium text-amber-900">
            Unclear: {counts.unclear}
          </span>
          <span className="rounded border border-[#E5E7EB] bg-[#F7F8FC] px-2 py-0.5 font-medium text-[#667085]">
            Missing: {counts.missing}
          </span>
          <span className="rounded border border-sky-200 bg-[#EFF6FF] px-2 py-0.5 font-medium text-[#1D4ED8]">
            Verified Quotes: {counts.verified}
          </span>
          {counts.positionCorrected > 0 && (
            <span className="rounded border border-sky-200 bg-sky-50 px-2 py-0.5 font-medium text-sky-800">
              Position Corrected: {counts.positionCorrected}
            </span>
          )}
          {counts.unverified > 0 && (
            <span className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 font-medium text-rose-800">
              Unverified: {counts.unverified}
            </span>
          )}
          {counts.edited > 0 && (
            <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-900">
              Edited: {counts.edited}
            </span>
          )}
        </div>
      </div>

      {requirements.length === 0 ? (
        <p className="p-5 text-xs text-[#667085]">No requirements remain in this list.</p>
      ) : (
        <div>
          <div className="hidden border-b border-[#E5E7EB] bg-[#F7F8FC]/80 px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-[#667085] md:grid md:grid-cols-12 md:gap-3 sm:px-5">
            <div className="md:col-span-4">Requirement</div>
            <div className="md:col-span-2">Classification</div>
            <div className="md:col-span-2">Category</div>
            <div className="md:col-span-2">Evidence</div>
            <div className="md:col-span-2 text-right">Verification &amp; Actions</div>
          </div>

          <div className="divide-y divide-[#E5E7EB]">
            {requirements.map((item, index) => {
              const evidence = item.sourceEvidence || {};
              const verificationStatus = evidence.verificationStatus || 'UNVERIFIED';
              const verificationLabel = VERIFICATION_LABELS[verificationStatus] || verificationStatus;
              const isModified = Boolean(item.userEditedText || item.userReclassified || item.userEdited);
              const isSelected = selectedIndex === index;

              return (
                <div
                  key={item.id || `req-${index}`}
                  onClick={() => onSelectRequirement?.(index)}
                  className={`cursor-pointer px-4 py-3 transition sm:px-5 ${
                    isSelected
                      ? 'border-l-2 border-l-[#7776D8] bg-[#F0F0FF]/55'
                      : 'hover:bg-[#F7F8FC]/80'
                  }`}
                >
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12 md:items-start md:gap-3">
                    <div className="space-y-1.5 md:col-span-4">
                      <input
                        type="text"
                        aria-label={`Requirement description ${index + 1}`}
                        value={item.requirement}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectRequirement?.(index);
                        }}
                        onFocus={() => onSelectRequirement?.(index)}
                        onChange={(e) => onUpdateRequirement(index, e.target.value)}
                        className="w-full rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#202939] focus:border-[#7776D8] focus:outline-none focus:ring-2 focus:ring-[#7776D8]/20"
                      />

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded border border-[#E5E7EB] bg-[#F7F8FC] px-1.5 py-0.5 text-[10px] font-medium text-[#667085]">
                          {isModified ? 'Edited by user' : 'AI extracted'}
                        </span>
                        {isModified && (
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                              item.editReviewed
                                ? 'border-emerald-200 bg-[#DFF4E8] text-emerald-900'
                                : 'border-amber-200 bg-[#FFF2D6] text-amber-900'
                            }`}
                          >
                            {item.editReviewed ? 'Edit Reviewed' : 'Edited — Re-review required'}
                          </span>
                        )}
                        {item.originalClassification && item.originalClassification !== item.classification && (
                          <span className="rounded border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-[10px] text-[#667085]">
                            Server: {item.originalClassification}
                          </span>
                        )}
                      </div>

                      {item.originalRequirement && item.originalRequirement !== item.requirement && (
                        <p className="text-[11px] text-[#667085]">
                          Original server-extracted text: &ldquo;{item.originalRequirement}&rdquo;
                        </p>
                      )}
                      {item.reason && <p className="text-[11px] leading-snug text-[#667085]">{item.reason}</p>}
                    </div>

                    <div className="flex items-center justify-between md:col-span-2 md:block">
                      <span className="text-[11px] font-medium text-[#667085] md:hidden">Classification</span>
                      <select
                        aria-label={`Classification for requirement ${index + 1}`}
                        value={item.classification}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => onReclassifyRequirement(index, e.target.value)}
                        className={`rounded-md border px-2 py-1 text-[11px] font-semibold focus:outline-none focus:ring-2 focus:ring-[#7776D8]/30 ${
                          CLASSIFICATION_STYLES[item.classification] || CLASSIFICATION_STYLES.MISSING
                        }`}
                      >
                        <option value="CONFIRMED">CONFIRMED</option>
                        <option value="UNCLEAR">UNCLEAR</option>
                        <option value="MISSING">MISSING</option>
                      </select>
                    </div>

                    <div className="flex items-center justify-between md:col-span-2 md:block">
                      <span className="text-[11px] font-medium text-[#667085] md:hidden">Category</span>
                      {item.semanticCategory ? (
                        <span className="inline-flex rounded-md border border-[#7776D8]/25 bg-[#F0F0FF] px-2 py-0.5 text-[11px] font-medium text-[#4F4EC0]">
                          {SEMANTIC_CATEGORY_LABELS[item.semanticCategory] || item.semanticCategory}
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#98A2B3]">—</span>
                      )}
                    </div>

                    <div className="md:col-span-2">
                      <span className="mb-0.5 block text-[11px] font-medium text-[#667085] md:hidden">Evidence</span>
                      {evidence.sourceQuote ? (
                        <div className="break-words text-[11px] text-[#202939]">
                          <span className="font-mono text-[#202939]">&ldquo;{evidence.sourceQuote}&rdquo;</span>
                          {evidence.sourceStart != null && evidence.sourceEnd != null && (
                            <span
                              title="Zero-based UTF-16 code-unit positions [start..end)"
                              className="ml-1.5 font-mono text-[10px] text-[#98A2B3]"
                            >
                              [{evidence.sourceStart}..{evidence.sourceEnd})
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#98A2B3]">
                          {item.classification === 'MISSING' ? 'No source quote needed' : 'No quote captured'}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1.5 md:col-span-2 md:flex-col md:items-end">
                      <span
                        title={
                          verificationStatus === 'NOT_APPLICABLE'
                            ? 'Source quotation verification does not apply to omitted decisions marked MISSING.'
                            : undefined
                        }
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                          VERIFICATION_STYLES[verificationStatus] || VERIFICATION_STYLES.UNVERIFIED
                        }`}
                      >
                        {(verificationStatus === 'VERIFIED' || verificationStatus === 'POSITION_CORRECTED') && (
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        )}
                        {verificationStatus === 'UNVERIFIED' && <ShieldX className="h-3 w-3" aria-hidden="true" />}
                        {verificationStatus === 'NOT_APPLICABLE' && (
                          <HelpCircle className="h-3 w-3" aria-hidden="true" />
                        )}
                        {verificationLabel}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            (onInspectRequirement || onSelectRequirement)?.(index);
                          }}
                          aria-label={`Inspect requirement ${index + 1}`}
                          className="inline-flex items-center gap-1 rounded border border-[#E5E7EB] bg-white px-2 py-0.5 text-[11px] font-medium text-[#667085] transition hover:border-[#7776D8]/40 hover:text-[#4F4EC0]"
                        >
                          <PanelRightOpen className="h-3 w-3" aria-hidden="true" />
                          <span className="xl:hidden">Inspect</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveRequirement(index);
                          }}
                          aria-label={`Remove requirement ${item.requirement}`}
                          className="inline-flex items-center gap-1 rounded border border-[#E5E7EB] bg-white px-2 py-0.5 text-[11px] font-medium text-[#667085] transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {(isModified || evidence.verificationWarning) && (
                    <div className="mt-2 space-y-1.5">
                      {isModified && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex flex-col gap-2 rounded-md border border-amber-200 bg-[#FFF2D6]/60 px-3 py-1.5 text-[11px] text-amber-950 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-start gap-1.5">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                            <span>
                              {item.editReviewed
                                ? 'Original server evidence remains preserved; user edit marked reviewed by reviewer.'
                                : 'Original server quotation remains preserved, but your modified requirement text or classification has not been independently re-verified.'}
                            </span>
                          </div>
                          {onToggleEditReviewed && (
                            <button
                              type="button"
                              onClick={() => onToggleEditReviewed(index)}
                              className="inline-flex shrink-0 items-center gap-1 self-start rounded border border-amber-300 bg-white px-2 py-0.5 text-[11px] font-medium text-amber-900 transition hover:bg-amber-50 sm:self-center"
                            >
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              {item.editReviewed ? 'Reviewed' : 'Mark edit reviewed'}
                            </button>
                          )}
                        </div>
                      )}

                      {evidence.verificationWarning && verificationStatus === 'POSITION_CORRECTED' && (
                        <div className="flex items-start gap-1.5 rounded-md border border-sky-200 bg-sky-50/70 px-3 py-1.5 text-[11px] text-sky-900">
                          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
                          <span>{evidence.verificationWarning}</span>
                        </div>
                      )}

                      {evidence.verificationWarning && verificationStatus !== 'POSITION_CORRECTED' && (
                        <div className="flex items-start gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] text-rose-900">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" aria-hidden="true" />
                          <span>{evidence.verificationWarning}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
