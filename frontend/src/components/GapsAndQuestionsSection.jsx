import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  HelpCircle,
  MessageSquareQuote,
  PanelRightOpen,
  Trash2,
} from 'lucide-react';
import { copyTextToClipboard } from '../utils/clipboard';

const PRIORITY_STYLES = {
  HIGH: 'border-rose-200 bg-rose-50 text-rose-800',
  MEDIUM: 'border-amber-200 bg-[#FFF2D6] text-amber-900',
  LOW: 'border-[#E5E7EB] bg-[#F7F8FC] text-[#667085]',
};

const DECISION_CATEGORY_LABELS = {
  IMPORTANT_IMPLEMENTATION_DECISION: 'Important decision',
  CONDITIONAL_DECISION: 'Conditional decision',
  OPTIONAL_SCOPE_DECISION: 'Optional scope decision',
};

const DECISION_CATEGORY_STYLES = {
  IMPORTANT_IMPLEMENTATION_DECISION: 'border-[#7776D8]/30 bg-[#F0F0FF] text-[#4F4EC0]',
  CONDITIONAL_DECISION: 'border-amber-200 bg-[#FFF2D6] text-amber-900',
  OPTIONAL_SCOPE_DECISION: 'border-[#E5E7EB] bg-[#F7F8FC] text-[#667085]',
};

const DIMENSION_LABELS = {
  PROJECT_SCOPE: 'Project scope',
  TECHNICAL_ARCHITECTURE: 'Technical architecture',
  DEVELOPMENT_EFFORT: 'Development effort',
  DELIVERY_TIMELINE: 'Delivery timeline',
  ACCEPTANCE_CRITERIA: 'Acceptance criteria',
};

function resolveMissingGroup(item) {
  const id = (item.id || '').toLowerCase();
  const topic = (item.topic || '').toLowerCase();
  if (id.includes('audience') || topic.includes('audience')) {
    return 'Target Audience';
  }
  if (id.includes('pages') || id.includes('screens') || id.includes('contracts') || topic.includes('scope')) {
    return 'Project Scope & Functionality';
  }
  if (id.includes('content-ownership') || topic.includes('copy') || topic.includes('branding assets')) {
    return 'Content & Responsibilities';
  }
  if (id.includes('responsive') || topic.includes('acceptance') || topic.includes('reliability')) {
    return 'Acceptance Criteria & Quality';
  }
  if (id.includes('hosting') || id.includes('store') || id.includes('deployment')) {
    return 'Hosting & Distribution';
  }
  if (id.includes('timeline') || topic.includes('timeline') || topic.includes('deadline')) {
    return 'Timeline';
  }
  return 'Technology, Auth & Storage';
}

export default function GapsAndQuestionsSection({
  vagueExpressions,
  missingChecklist,
  clarificationQuestions,
  selectedQuestionIndex,
  onSelectQuestion,
  onInspectQuestion,
  onUpdateQuestion,
  onRemoveQuestion,
}) {
  const [copiedQuestionId, setCopiedQuestionId] = useState(null);

  const groupedMissing = [];
  const groupMap = new Map();
  for (const item of missingChecklist || []) {
    const groupName = resolveMissingGroup(item);
    if (!groupMap.has(groupName)) {
      const bucket = { groupName, items: [] };
      groupMap.set(groupName, bucket);
      groupedMissing.push(bucket);
    }
    groupMap.get(groupName).items.push(item);
  }

  const handleCopySingleQuestion = async (id, text) => {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedQuestionId(id);
      setTimeout(() => {
        setCopiedQuestionId((curr) => (curr === id ? null : curr));
      }, 1600);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section
          id="vague-expressions-section"
          aria-labelledby="vague-expressions-heading"
          className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-2xs lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2">
              <MessageSquareQuote className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <h3 id="vague-expressions-heading" className="text-sm font-semibold text-[#202939]">
                Vague &amp; Ambiguous Expressions
              </h3>
            </div>
            <span className="rounded bg-[#F7F8FC] px-2 py-0.5 text-[11px] font-medium text-[#667085]">
              {vagueExpressions.length}
            </span>
          </div>

          {vagueExpressions.length === 0 ? (
            <p className="p-4 text-xs text-[#667085] sm:p-5">No ambiguous expressions were flagged.</p>
          ) : (
            <div className="divide-y divide-[#E5E7EB]">
              {vagueExpressions.map((item, idx) => (
                <div key={`${item.phrase}-${idx}`} className="px-4 py-3 sm:px-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="rounded border border-amber-200 bg-[#FFF2D6] px-2 py-0.5 font-mono text-xs font-semibold text-amber-950">
                      &ldquo;{item.phrase}&rdquo;
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#202939]">{item.whyUnclear}</p>
                  {item.clarificationDirection && (
                    <p className="mt-1 text-[11px] text-[#667085]">
                      <span className="font-medium text-[#202939]">Clarify:</span> {item.clarificationDirection}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section
          id="missing-section"
          aria-labelledby="missing-checklist-heading"
          className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-2xs lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-[#7776D8]" aria-hidden="true" />
              <h3 id="missing-checklist-heading" className="text-sm font-semibold text-[#202939]">
                Missing Information Checklist
              </h3>
            </div>
            <span className="rounded-md border border-[#E5E7EB] bg-[#F7F8FC] px-2 py-0.5 text-[11px] font-medium text-[#667085]">
              {missingChecklist.length} project-type checks
            </span>
          </div>

          {missingChecklist.length === 0 ? (
            <p className="p-4 text-xs text-[#667085] sm:p-5">No additional missing project decisions detected.</p>
          ) : (
            <div className="divide-y divide-[#E5E7EB]">
              {groupedMissing.map((group) => (
                <div key={group.groupName}>
                  <div className="bg-[#F7F8FC]/85 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#667085] sm:px-5">
                    {group.groupName}
                  </div>
                  <div className="divide-y divide-[#E5E7EB]">
                    {group.items.map((item) => {
                      const categoryKey = item.decisionCategory || 'CONDITIONAL_DECISION';
                      return (
                        <div key={item.id} className="px-4 py-3 sm:px-5">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-[#202939]">{item.topic}</p>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                                  DECISION_CATEGORY_STYLES[categoryKey] || DECISION_CATEGORY_STYLES.CONDITIONAL_DECISION
                                }`}
                              >
                                {DECISION_CATEGORY_LABELS[categoryKey] || categoryKey}
                              </span>
                              <span className="rounded border border-[#E5E7EB] bg-[#F7F8FC] px-1.5 py-0.5 text-[10px] font-medium text-[#667085]">
                                {item.status || 'To be confirmed.'}
                              </span>
                            </div>
                          </div>
                          {item.explanation && <p className="mt-1 text-xs text-[#667085]">{item.explanation}</p>}
                          {item.whyItMatters && (
                            <p className="mt-1 text-[11px] text-[#667085]">
                              <span className="font-medium text-[#202939]">Impact:</span> {item.whyItMatters}
                            </p>
                          )}
                          {item.relevantDimensions && item.relevantDimensions.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {item.relevantDimensions.map((dim) => (
                                <span
                                  key={dim}
                                  className="rounded bg-[#F7F8FC] px-1.5 py-0.5 text-[10px] font-medium text-[#667085] ring-1 ring-[#E5E7EB]"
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
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section
        id="questions-section"
        aria-labelledby="questions-heading"
        className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-2xs"
      >
        <div className="flex flex-col gap-1 border-b border-[#E5E7EB] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-[#7776D8]" aria-hidden="true" />
            <div>
              <h3 id="questions-heading" className="text-sm font-semibold text-[#202939]">
                Prioritised Clarification Questions
              </h3>
              <p className="text-xs text-[#667085]">
                Ranked by impact on scope, architecture, effort, timeline, and acceptance. Edit directly or select to
                inspect details.
              </p>
            </div>
          </div>
          <span className="self-start rounded-md border border-[#E5E7EB] bg-[#F7F8FC] px-2 py-0.5 text-[11px] font-medium text-[#667085] sm:self-center">
            {clarificationQuestions.length} questions
          </span>
        </div>

        {clarificationQuestions.length === 0 ? (
          <p className="p-4 text-xs text-[#667085] sm:p-5">No clarification questions remain.</p>
        ) : (
          <div>
            <div className="hidden border-b border-[#E5E7EB] bg-[#F7F8FC]/80 px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-[#667085] md:grid md:grid-cols-12 md:gap-3 sm:px-5">
              <div className="md:col-span-6">Question</div>
              <div className="md:col-span-2">Priority</div>
              <div className="md:col-span-2">Impact</div>
              <div className="md:col-span-2 text-right">Actions</div>
            </div>

            <div className="divide-y divide-[#E5E7EB]">
              {clarificationQuestions.map((q, idx) => {
                const isSelected = selectedQuestionIndex === idx;
                const qKey = q.id || `q-${idx}`;
                const isCopied = copiedQuestionId === qKey;

                return (
                  <div
                    key={qKey}
                    onClick={() => onSelectQuestion?.(idx)}
                    className={`cursor-pointer px-4 py-3 transition sm:px-5 ${
                      isSelected ? 'border-l-2 border-l-[#7776D8] bg-[#F0F0FF]/55' : 'hover:bg-[#F7F8FC]/80'
                    }`}
                  >
                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12 md:items-start md:gap-3">
                      <div className="space-y-1.5 md:col-span-6">
                        <input
                          type="text"
                          aria-label={`Clarification question ${idx + 1}`}
                          value={q.question}
                          onClick={(e) => {
                            e.stopPropagation();
                            (onInspectQuestion || onSelectQuestion)?.(idx);
                          }}
                          onFocus={() => onSelectQuestion?.(idx)}
                          onChange={(e) => onUpdateQuestion(idx, e.target.value)}
                          className="w-full rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#202939] focus:border-[#7776D8] focus:outline-none focus:ring-2 focus:ring-[#7776D8]/20"
                        />
                        {q.whyItMatters && (
                          <p className="text-[11px] leading-snug text-[#667085]">{q.whyItMatters}</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between md:col-span-2 md:block">
                        <span className="text-[11px] font-medium text-[#667085] md:hidden">Priority</span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                              PRIORITY_STYLES[q.priority] || PRIORITY_STYLES.LOW
                            }`}
                          >
                            {q.priority}
                          </span>
                          {q.userEdited && (
                            <span className="rounded border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#667085]">
                              Edited
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="md:col-span-2">
                        <span className="mb-0.5 block text-[11px] font-medium text-[#667085] md:hidden">Impact</span>
                        <p className="text-[11px] font-medium text-[#202939]">{q.relatedRequirement}</p>
                        {q.impactDimensions && q.impactDimensions.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {q.impactDimensions.map((dim) => (
                              <span
                                key={dim}
                                className="rounded bg-[#F7F8FC] px-1.5 py-0.5 text-[10px] text-[#667085] ring-1 ring-[#E5E7EB]"
                              >
                                {DIMENSION_LABELS[dim] || dim}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-1 md:col-span-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopySingleQuestion(qKey, q.question);
                          }}
                          aria-label={`Copy question ${idx + 1}`}
                          className="inline-flex items-center gap-1 rounded border border-[#E5E7EB] bg-white px-2 py-1 text-[11px] font-medium text-[#667085] transition hover:bg-[#F7F8FC] hover:text-[#202939]"
                        >
                          {isCopied ? (
                            <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>{isCopied ? 'Copied' : 'Copy'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            (onInspectQuestion || onSelectQuestion)?.(idx);
                          }}
                          aria-label={`Inspect question ${idx + 1}`}
                          className="inline-flex items-center gap-1 rounded border border-[#E5E7EB] bg-white px-2 py-1 text-[11px] font-medium text-[#667085] transition hover:border-[#7776D8]/40 hover:text-[#4F4EC0] xl:hidden"
                        >
                          <PanelRightOpen className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveQuestion(idx);
                          }}
                          aria-label={`Remove question ${idx + 1}`}
                          className="inline-flex items-center gap-1 rounded border border-[#E5E7EB] bg-white px-2 py-1 text-[11px] font-medium text-[#667085] transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          <span className="sr-only sm:not-sr-only">Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
