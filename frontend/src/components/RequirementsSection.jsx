import { AlertTriangle, HelpCircle, ShieldCheck, ShieldX, Trash2 } from 'lucide-react';

const CLASSIFICATION_STYLES = {
  CONFIRMED: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  UNCLEAR: 'border-amber-200 bg-amber-50 text-amber-800',
  MISSING: 'border-slate-200 bg-slate-100 text-slate-700',
};

const VERIFICATION_STYLES = {
  VERIFIED: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  UNVERIFIED: 'border-rose-200 bg-rose-50 text-rose-800',
  NOT_APPLICABLE: 'border-slate-200 bg-slate-100 text-slate-600',
};

export default function RequirementsSection({
  requirements,
  counts,
  onUpdateRequirement,
  onReclassifyRequirement,
  onRemoveRequirement,
}) {
  return (
    <section
      id="requirements-section"
      aria-labelledby="requirements-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 id="requirements-heading" className="text-base font-semibold text-slate-900">
            Requirement Classification &amp; Source Verification
          </h3>
          <p className="mt-0.5 text-xs text-slate-600">
            AI-extracted items are verified by the Source Integrity Gate. Edit descriptions, reclassify, or remove
            findings; modified rows are tagged as user-edited.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800">
            Confirmed: {counts.confirmed}
          </span>
          <span className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 font-medium text-amber-800">
            Unclear: {counts.unclear}
          </span>
          <span className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
            Missing: {counts.missing}
          </span>
          <span className="rounded-md border border-emerald-200 bg-white px-2.5 py-1 font-medium text-emerald-700">
            Verified: {counts.verified}
          </span>
          {counts.unverified > 0 && (
            <span className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-800">
              Unverified: {counts.unverified}
            </span>
          )}
        </div>
      </div>

      {requirements.length === 0 ? (
        <p className="mt-4 text-sm text-slate-600">No requirements remain in this list.</p>
      ) : (
        <div className="mt-4 space-y-3">
          {requirements.map((item, index) => {
            const evidence = item.sourceEvidence || {};
            const verificationStatus = evidence.verificationStatus || 'UNVERIFIED';

            return (
              <div
                key={`req-${index}`}
                className="rounded-lg border border-slate-200 bg-slate-50/40 p-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Classification for requirement ${index + 1}`}
                        value={item.classification}
                        onChange={(e) => onReclassifyRequirement(index, e.target.value)}
                        className={`rounded-md border px-2 py-0.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900 ${
                          CLASSIFICATION_STYLES[item.classification] || CLASSIFICATION_STYLES.MISSING
                        }`}
                      >
                        <option value="CONFIRMED">CONFIRMED</option>
                        <option value="UNCLEAR">UNCLEAR</option>
                        <option value="MISSING">MISSING</option>
                      </select>

                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${
                          VERIFICATION_STYLES[verificationStatus] || VERIFICATION_STYLES.UNVERIFIED
                        }`}
                      >
                        {verificationStatus === 'VERIFIED' && <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
                        {verificationStatus === 'UNVERIFIED' && <ShieldX className="h-3.5 w-3.5" aria-hidden="true" />}
                        {verificationStatus === 'NOT_APPLICABLE' && (
                          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {verificationStatus}
                      </span>

                      <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {item.userEdited ? 'Edited by user' : 'AI extracted'}
                      </span>

                      {item.originalClassification && item.originalClassification !== item.classification && (
                        <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-500">
                          Server: {item.originalClassification}
                        </span>
                      )}
                    </div>

                    <input
                      type="text"
                      aria-label={`Requirement description ${index + 1}`}
                      value={item.requirement}
                      onChange={(e) => onUpdateRequirement(index, e.target.value)}
                      className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                    />

                    {item.reason && <p className="text-xs leading-relaxed text-slate-600">{item.reason}</p>}

                    {evidence.sourceQuote && (
                      <div className="break-words rounded-md border border-slate-200 bg-white px-3 py-2 text-xs">
                        <span className="font-medium text-slate-700">Source Quote: </span>
                        <span className="font-mono text-slate-900">&ldquo;{evidence.sourceQuote}&rdquo;</span>
                        {evidence.sourceStart != null && evidence.sourceEnd != null && (
                          <span className="ml-2 font-mono text-slate-500">
                            [{evidence.sourceStart}..{evidence.sourceEnd})
                          </span>
                        )}
                      </div>
                    )}

                    {evidence.verificationWarning && (
                      <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                        <span>{evidence.verificationWarning}</span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveRequirement(index)}
                    aria-label={`Remove requirement ${item.requirement}`}
                    className="inline-flex items-center gap-1 self-start rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
