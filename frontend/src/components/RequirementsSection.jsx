import { AlertTriangle, CheckCircle2, HelpCircle, Info, PanelRightOpen, ShieldCheck, ShieldX, Trash2 } from 'lucide-react';
import AutoResizeTextarea from './AutoResizeTextarea';

const CLASSIFICATION_STYLES = {
  CONFIRMED: 'border-[#111111] bg-[#111111] text-[#FFFFFF]',
  UNCLEAR: 'border-[#D2D2CF] bg-[#F4F4F2] text-[#111111]',
  MISSING: 'border-dashed border-[#666666] bg-[#FFFFFF] text-[#555555]',
};

const VERIFICATION_STYLES = {
  VERIFIED: 'border-[#111111] bg-[#FFFFFF] text-[#111111]',
  POSITION_CORRECTED: 'border-[#D2D2CF] bg-[#F4F4F2] text-[#111111]',
  UNVERIFIED: 'border-dashed border-[#666666] bg-[#FAFAFA] text-[#333333]',
  NOT_APPLICABLE: 'border-[#E8E8E6] bg-[#FAFAFA] text-[#666666]',
};

const VERIFICATION_LABELS = {
  VERIFIED: 'Source quote matched',
  POSITION_CORRECTED: 'Quote position corrected',
  UNVERIFIED: 'UNVERIFIED',
  NOT_APPLICABLE: 'NO QUOTE REQUIRED',
};

const SEMANTIC_CATEGORY_LABELS = {
  PRIMARY_PROJECT_DELIVERABLE: 'Primary Deliverable',
  BUSINESS_CONTEXT: 'Business Context',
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
      className="scroll-mt-20 space-y-4 border-b border-[#E8E8E6] pb-8"
    >
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 id="requirements-heading" className="text-base font-medium tracking-tight text-[#111111]">
            Extracted Requirements
          </h2>
          <p className="mt-0.5 text-xs text-[#555555]">
            Click any requirement to highlight its exact quote in the client&apos;s message above. Your edits never alter original quotes.
          </p>
        </div>

      </div>

      {requirements.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[#E8E8E6] p-5 text-sm text-[#555555]">
          No requirements remain in this list.
        </p>
      ) : (
        <div className="divide-y divide-[#E8E8E6] rounded-lg border border-[#E8E8E6] bg-[#FFFFFF]">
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
                className={`cursor-pointer px-4 py-3.5 transition sm:px-5 ${
                  isSelected
                    ? 'border-l-2 border-l-[#111111] bg-[#FAFAFA]'
                    : 'hover:bg-[#FAFAFA]'
                }`}
              >
                <div className="flex flex-col gap-2.5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <AutoResizeTextarea
                      minRows={1}
                      aria-label={`Requirement description ${index + 1}`}
                      value={item.requirement}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectRequirement?.(index);
                      }}
                      onFocus={() => onSelectRequirement?.(index)}
                      onChange={(e) => onUpdateRequirement(index, e.target.value)}
                      className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-sm font-medium text-[#111111] transition hover:border-[#E8E8E6] focus:border-[#111111] focus:bg-[#FFFFFF] focus:outline-none"
                    />

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded border border-[#E8E8E6] bg-[#FAFAFA] px-2 py-0.5 text-[11px] text-[#555555]">
                        {isModified ? 'Edited by user' : 'AI extracted'}
                      </span>
                      {item.semanticCategory && (
                        <span className="inline-flex rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2 py-0.5 text-[11px] text-[#555555]">
                          {SEMANTIC_CATEGORY_LABELS[item.semanticCategory] || item.semanticCategory}
                        </span>
                      )}
                      {isModified && (
                        <span
                          className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                            item.editReviewed
                              ? 'border-[#111111] bg-[#FFFFFF] text-[#111111]'
                              : 'border-dashed border-[#666666] bg-[#F4F4F2] text-[#111111]'
                          }`}
                        >
                          {item.editReviewed ? 'Edit Reviewed' : 'Edited — Re-review required'}
                        </span>
                      )}
                      {item.originalClassification && item.originalClassification !== item.classification && (
                        <span className="rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[11px] text-[#555555]">
                          Server: {item.originalClassification}
                        </span>
                      )}
                    </div>

                    {item.originalRequirement && item.originalRequirement !== item.requirement && (
                      <p className="text-xs text-[#555555]">
                        Original server-extracted text: &ldquo;{item.originalRequirement}&rdquo;
                      </p>
                    )}
                    {item.reason && <p className="text-xs leading-relaxed text-[#555555]">{item.reason}</p>}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 lg:pt-0.5">
                    <select
                      aria-label={`Classification for requirement ${index + 1}`}
                      value={item.classification}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => onReclassifyRequirement(index, e.target.value)}
                      className={`rounded border px-2.5 py-1 font-mono text-[11px] font-medium focus:outline-none ${
                        CLASSIFICATION_STYLES[item.classification] || CLASSIFICATION_STYLES.MISSING
                      }`}
                    >
                      <option value="CONFIRMED">CONFIRMED</option>
                      <option value="UNCLEAR">UNCLEAR</option>
                      <option value="MISSING">MISSING</option>
                    </select>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        (onInspectRequirement || onSelectRequirement)?.(index);
                      }}
                      aria-label={`Inspect requirement ${index + 1}`}
                      className="inline-flex items-center gap-1 rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#555555] transition hover:border-[#111111] hover:text-[#111111]"
                    >
                      <PanelRightOpen className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Inspect</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveRequirement(index);
                      }}
                      aria-label={`Remove requirement ${item.requirement}`}
                      className="inline-flex items-center gap-1 rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#555555] transition hover:border-[#111111] hover:text-[#111111]"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>

                {/* Supporting tier: Full verbatim source quotation + deterministic verification */}
                <div className="mt-2.5 flex flex-col gap-2 rounded border border-[#E8E8E6] bg-[#FAFAFA] px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    {evidence.sourceQuote ? (
                      <div className="break-words text-xs text-[#111111]">
                        <span className="mr-1.5 text-[11px] font-medium text-[#555555]">
                          Source quote:
                        </span>
                        <span className="italic text-[#111111]">&ldquo;{evidence.sourceQuote}&rdquo;</span>
                      </div>
                    ) : (
                      <span className="text-xs text-[#666666]">
                        {item.classification === 'MISSING' ? 'Not mentioned in client message' : 'No exact phrase matched'}
                      </span>
                    )}
                  </div>

                  <span
                    title={
                      verificationStatus === 'NOT_APPLICABLE'
                        ? 'Source quotation verification does not apply to omitted decisions marked MISSING.'
                        : undefined
                    }
                    className={`inline-flex shrink-0 items-center gap-1 self-start rounded border px-2 py-0.5 font-mono text-[11px] font-medium sm:self-center ${
                      VERIFICATION_STYLES[verificationStatus] || VERIFICATION_STYLES.UNVERIFIED
                    }`}
                  >
                    {(verificationStatus === 'VERIFIED' || verificationStatus === 'POSITION_CORRECTED') && (
                      <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    {verificationStatus === 'UNVERIFIED' && <ShieldX className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />}
                    {verificationStatus === 'NOT_APPLICABLE' && (
                      <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    {verificationLabel}
                  </span>
                </div>

                {(isModified || evidence.verificationWarning) && (
                  <div className="mt-2 space-y-1.5">
                    {isModified && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex flex-col gap-2 rounded border border-[#D2D2CF] bg-[#F4F4F2] px-3 py-1.5 text-xs text-[#111111] sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-start gap-1.5">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#555555]" strokeWidth={1.75} aria-hidden="true" />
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
                            className="inline-flex shrink-0 items-center gap-1 self-start rounded border border-[#111111] bg-[#FFFFFF] px-2 py-0.5 text-xs font-medium text-[#111111] transition hover:bg-[#111111] hover:text-[#FFFFFF] sm:self-center"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            {item.editReviewed ? 'Reviewed' : 'Mark edit reviewed'}
                          </button>
                        )}
                      </div>
                    )}

                    {evidence.verificationWarning && verificationStatus === 'POSITION_CORRECTED' && (
                      <div className="flex items-start gap-1.5 rounded border border-[#E8E8E6] bg-[#FAFAFA] px-3 py-1.5 text-xs text-[#555555]">
                        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#111111]" strokeWidth={1.75} aria-hidden="true" />
                        <span>{evidence.verificationWarning}</span>
                      </div>
                    )}

                    {evidence.verificationWarning && verificationStatus !== 'POSITION_CORRECTED' && (
                      <div className="flex items-start gap-1.5 rounded border border-dashed border-[#666666] bg-[#FAFAFA] px-3 py-1.5 text-xs text-[#333333]">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#333333]" strokeWidth={1.75} aria-hidden="true" />
                        <span>{evidence.verificationWarning}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
