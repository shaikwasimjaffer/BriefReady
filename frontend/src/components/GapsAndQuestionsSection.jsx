import { AlertCircle, HelpCircle, MessageSquareQuote, Trash2 } from 'lucide-react';

const PRIORITY_STYLES = {
  HIGH: 'border-rose-200 bg-rose-50 text-rose-800',
  MEDIUM: 'border-amber-200 bg-amber-50 text-amber-800',
  LOW: 'border-slate-200 bg-slate-100 text-slate-700',
};

const DECISION_CATEGORY_LABELS = {
  IMPORTANT_IMPLEMENTATION_DECISION: 'Important decision',
  CONDITIONAL_DECISION: 'Conditional decision',
  OPTIONAL_SCOPE_DECISION: 'Optional scope decision',
};

const DECISION_CATEGORY_STYLES = {
  IMPORTANT_IMPLEMENTATION_DECISION: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  CONDITIONAL_DECISION: 'border-amber-200 bg-amber-50 text-amber-800',
  OPTIONAL_SCOPE_DECISION: 'border-slate-200 bg-slate-100 text-slate-700',
};

const DIMENSION_LABELS = {
  PROJECT_SCOPE: 'Project scope',
  TECHNICAL_ARCHITECTURE: 'Technical architecture',
  DEVELOPMENT_EFFORT: 'Development effort',
  DELIVERY_TIMELINE: 'Delivery timeline',
  ACCEPTANCE_CRITERIA: 'Acceptance criteria',
};

export default function GapsAndQuestionsSection({
  vagueExpressions,
  missingChecklist,
  clarificationQuestions,
  onUpdateQuestion,
  onRemoveQuestion,
}) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="vague-expressions-heading"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
        >
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <MessageSquareQuote className="h-4 w-4 text-amber-600" aria-hidden="true" />
            <h3 id="vague-expressions-heading" className="text-base font-semibold text-slate-900">
              Vague &amp; Ambiguous Expressions
            </h3>
          </div>
          {vagueExpressions.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">No ambiguous expressions were flagged.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {vagueExpressions.map((item, idx) => (
                <div key={`${item.phrase}-${idx}`} className="rounded-lg border border-amber-200/80 bg-amber-50/40 p-3.5">
                  <p className="text-sm font-semibold text-slate-900">&ldquo;{item.phrase}&rdquo;</p>
                  <p className="mt-1 text-xs text-slate-700">{item.whyUnclear}</p>
                  <p className="mt-1.5 text-xs font-medium text-amber-900">
                    Clarification direction: {item.clarificationDirection}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section
          aria-labelledby="missing-checklist-heading"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-slate-700" aria-hidden="true" />
              <h3 id="missing-checklist-heading" className="text-base font-semibold text-slate-900">
                Missing Information Checklist
              </h3>
            </div>
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              {missingChecklist.length} project-type checks (separate from AI counts)
            </span>
          </div>
          {missingChecklist.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">No additional missing project decisions detected.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {missingChecklist.map((item) => {
                const categoryKey = item.decisionCategory || 'CONDITIONAL_DECISION';
                return (
                  <div key={item.id} className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900">{item.topic}</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                            DECISION_CATEGORY_STYLES[categoryKey] || DECISION_CATEGORY_STYLES.CONDITIONAL_DECISION
                          }`}
                        >
                          {DECISION_CATEGORY_LABELS[categoryKey] || categoryKey}
                        </span>
                        <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700">
                          {item.status || 'To be confirmed.'}
                        </span>
                      </div>
                    </div>
                    {item.explanation && <p className="mt-1.5 text-xs text-slate-700">{item.explanation}</p>}
                    {item.whyItMatters && (
                      <p className="mt-1 text-xs text-slate-600">
                        <span className="font-medium text-slate-700">Why it matters:</span> {item.whyItMatters}
                      </p>
                    )}
                    {item.relatedRequirement && (
                      <p className="mt-1 text-[11px] text-slate-500">Related: {item.relatedRequirement}</p>
                    )}
                    {item.relevantDimensions && item.relevantDimensions.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {item.relevantDimensions.map((dim) => (
                          <span
                            key={dim}
                            className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[11px] font-medium text-slate-700"
                          >
                            {DIMENSION_LABELS[dim] || dim}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <section
        id="questions-section"
        aria-labelledby="questions-heading"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <HelpCircle className="h-4 w-4 text-slate-700" aria-hidden="true" />
          <div>
            <h3 id="questions-heading" className="text-base font-semibold text-slate-900">
              Prioritised Clarification Questions
            </h3>
            <p className="text-xs text-slate-600">
              Ranked by impact on architecture, core scope, feature behaviour, timeline, and optional preferences. Edit
              or remove items before sharing with your client.
            </p>
          </div>
        </div>

        {clarificationQuestions.length === 0 ? (
          <p className="mt-4 text-sm text-slate-600">No clarification questions remain.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {clarificationQuestions.map((q, idx) => (
              <div key={q.id || idx} className="rounded-lg border border-slate-200 bg-slate-50/40 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${
                          PRIORITY_STYLES[q.priority] || PRIORITY_STYLES.LOW
                        }`}
                      >
                        {q.priority}
                      </span>
                      <span className="text-xs font-medium text-slate-600">
                        Related: {q.relatedRequirement}
                      </span>
                      {q.userEdited && (
                        <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          Edited by user
                        </span>
                      )}
                    </div>

                    <input
                      type="text"
                      aria-label={`Clarification question ${idx + 1}`}
                      value={q.question}
                      onChange={(e) => onUpdateQuestion(idx, e.target.value)}
                      className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                    />

                    <div className="space-y-1 text-xs text-slate-600">
                      {q.whyItMatters && (
                        <p>
                          <span className="font-medium text-slate-700">Why it matters:</span> {q.whyItMatters}
                        </p>
                      )}
                      {q.impactIfUnanswered && (
                        <p>
                          <span className="font-medium text-slate-700">Impact if unanswered:</span>{' '}
                          {q.impactIfUnanswered}
                        </p>
                      )}
                    </div>

                    {q.impactDimensions && q.impactDimensions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {q.impactDimensions.map((dim) => (
                          <span
                            key={dim}
                            className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[11px] font-medium text-slate-700"
                          >
                            {DIMENSION_LABELS[dim] || dim}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveQuestion(idx)}
                    aria-label={`Remove question ${idx + 1}`}
                    className="inline-flex items-center gap-1 self-start rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
