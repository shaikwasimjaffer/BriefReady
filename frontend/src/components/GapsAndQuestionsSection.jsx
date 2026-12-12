import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  HelpCircle,
  MessageSquareQuote,
  PanelRightOpen,
  Pencil,
  Trash2,
} from 'lucide-react';
import { copyTextToClipboard } from '../utils/clipboard';
import AutoResizeTextarea from './AutoResizeTextarea';

const PRIORITY_STYLES = {
  HIGH: 'border-rose-200 bg-rose-50 text-rose-800',
  MEDIUM: 'border-amber-200 bg-[#FFF2D6] text-amber-900',
  LOW: 'border-[#E5E7EB] bg-[#F7F8FC] text-[#475467]',
};

const DECISION_CATEGORY_LABELS = {
  IMPORTANT_IMPLEMENTATION_DECISION: 'Important decision',
  CONDITIONAL_DECISION: 'Conditional decision',
  OPTIONAL_SCOPE_DECISION: 'Optional scope decision',
};

const DECISION_CATEGORY_STYLES = {
  IMPORTANT_IMPLEMENTATION_DECISION: 'border-[#4F4EC0]/30 bg-[#F0F0FF] text-[#4F4EC0]',
  CONDITIONAL_DECISION: 'border-amber-200 bg-[#FFF2D6] text-amber-900',
  OPTIONAL_SCOPE_DECISION: 'border-[#E5E7EB] bg-[#F7F8FC] text-[#475467]',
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
  const [editingQuestionKey, setEditingQuestionKey] = useState(null);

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

  const hasVagueExpressions = vagueExpressions.length > 0;

  const missingSectionNode = (extraClassName = '') => (
    <section
      id="missing-section"
      aria-labelledby="missing-checklist-heading"
      className={`scroll-mt-20 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-2xs ${extraClassName}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-[#4F4EC0]" aria-hidden="true" />
          <h2 id="missing-checklist-heading" className="text-base font-semibold text-[#202939]">
            Missing Information Checklist
          </h2>
        </div>
        <span className="rounded-md border border-[#E5E7EB] bg-[#F7F8FC] px-2 py-0.5 text-xs font-medium text-[#475467]">
          {missingChecklist.length} project-type checks
        </span>
      </div>

      {missingChecklist.length === 0 ? (
        <p className="p-4 text-sm text-[#475467] sm:p-5">No additional missing project decisions detected.</p>
      ) : (
        <div className="divide-y divide-[#E5E7EB]">
          {groupedMissing.map((group) => (
            <div key={group.groupName}>
              <div className="bg-[#F7F8FC]/85 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#475467] sm:px-5">
                {group.groupName}
              </div>
              <div className="divide-y divide-[#E5E7EB]">
                {group.items.map((item) => {
                  const categoryKey = item.decisionCategory || 'CONDITIONAL_DECISION';
                  return (
                    <div key={item.id} className="px-4 py-3 sm:px-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-[#202939]">{item.topic}</p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded border px-2 py-0.5 text-xs font-medium ${
                              DECISION_CATEGORY_STYLES[categoryKey] || DECISION_CATEGORY_STYLES.CONDITIONAL_DECISION
                            }`}
                          >
                            {DECISION_CATEGORY_LABELS[categoryKey] || categoryKey}
                          </span>
                          <span className="rounded border border-[#E5E7EB] bg-[#F7F8FC] px-2 py-0.5 text-xs font-medium text-[#475467]">
                            {item.status || 'To be confirmed.'}
                          </span>
                        </div>
                      </div>
                      {item.explanation && (
                        <p className="mt-1 text-xs leading-relaxed text-[#475467]">{item.explanation}</p>
                      )}
                      {item.whyItMatters && (
                        <p className="mt-1 text-xs text-[#475467]">
                          <span className="font-medium text-[#202939]">Impact:</span> {item.whyItMatters}
                        </p>
                      )}
                      {item.relevantDimensions && item.relevantDimensions.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {item.relevantDimensions.map((dim) => (
                            <span
                              key={dim}
                              className="rounded bg-[#F7F8FC] px-2 py-0.5 text-xs font-medium text-[#475467] ring-1 ring-[#E5E7EB]"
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
  );

  return (
    <div className="space-y-5">
      {!hasVagueExpressions ? (
        <>
          <div
            id="vague-expressions-section"
            role="status"
            aria-labelledby="vague-expressions-heading"
            className="scroll-mt-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 shadow-2xs sm:px-5"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <h2 id="vague-expressions-heading" className="text-xs font-medium text-[#475467]">
                No unclear expressions detected in this request.
              </h2>
            </div>
            <span className="rounded border border-[#E5E7EB] bg-[#F7F8FC] px-2 py-0.5 text-xs font-medium text-[#596579]">
              0 flagged
            </span>
          </div>

          {missingSectionNode()}
        </>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
          <section
            id="vague-expressions-section"
            aria-labelledby="vague-expressions-heading"
            className="scroll-mt-20 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-2xs xl:col-span-5"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2">
                <MessageSquareQuote className="h-4 w-4 text-amber-700" aria-hidden="true" />
                <h2 id="vague-expressions-heading" className="text-base font-semibold text-[#202939]">
                  Vague &amp; Ambiguous Expressions
                </h2>
              </div>
              <span className="rounded bg-[#F7F8FC] px-2 py-0.5 text-xs font-medium text-[#475467]">
                {vagueExpressions.length} flagged
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 p-4 sm:p-5">
              {vagueExpressions.map((item, idx) => (
                <div
                  key={`${item.phrase}-${idx}`}
                  className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FC]/60 p-3"
                >
                  <span className="inline-block rounded border border-amber-200 bg-[#FFF2D6] px-2 py-0.5 font-mono text-xs font-semibold text-amber-950">
                    &ldquo;{item.phrase}&rdquo;
                  </span>
                  <p className="mt-2 text-xs leading-relaxed text-[#202939]">{item.whyUnclear}</p>
                  {item.clarificationDirection && (
                    <p className="mt-1.5 text-xs leading-relaxed text-[#475467]">
                      <span className="font-semibold text-[#202939]">Suggested clarification:</span>{' '}
                      {item.clarificationDirection}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>

          {missingSectionNode('xl:col-span-7')}
        </div>
      )}

      <section
        id="questions-section"
        aria-labelledby="questions-heading"
        className="scroll-mt-20 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-2xs"
      >
        <div className="flex flex-col gap-1 border-b border-[#E5E7EB] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-[#4F4EC0]" aria-hidden="true" />
            <div>
              <h2 id="questions-heading" className="text-base font-semibold text-[#202939]">
                Prioritised Clarification Questions
              </h2>
              <p className="text-xs text-[#475467]">
                Ranked by impact on scope, architecture, effort, timeline, and acceptance. Edit directly or select to
                inspect details.
              </p>
            </div>
          </div>
          <span className="self-start rounded-md border border-[#E5E7EB] bg-[#F7F8FC] px-2 py-0.5 text-xs font-medium text-[#475467] sm:self-center">
            {clarificationQuestions.length} questions
          </span>
        </div>

        {clarificationQuestions.length === 0 ? (
          <p className="p-4 text-sm text-[#475467] sm:p-5">No clarification questions remain.</p>
        ) : (
          <div className="divide-y divide-[#E5E7EB]">
            {clarificationQuestions.map((q, idx) => {
              const isSelected = selectedQuestionIndex === idx;
              const qKey = q.id || `q-${idx}`;
              const isCopied = copiedQuestionId === qKey;
              const isEditing = editingQuestionKey === qKey;

              return (
                <div
                  key={qKey}
                  onClick={() => onSelectQuestion?.(idx)}
                  className={`cursor-pointer px-4 py-3.5 transition sm:px-5 ${
                    isSelected ? 'border-l-2 border-l-[#4F4EC0] bg-[#F0F0FF]/55' : 'hover:bg-[#F7F8FC]/80'
                  }`}
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${
                            PRIORITY_STYLES[q.priority] || PRIORITY_STYLES.LOW
                          }`}
                        >
                          {q.priority === 'HIGH' && <AlertTriangle className="h-3 w-3" aria-hidden="true" />}
                          {q.priority === 'MEDIUM' && <AlertCircle className="h-3 w-3" aria-hidden="true" />}
                          {q.priority !== 'HIGH' && q.priority !== 'MEDIUM' && (
                            <HelpCircle className="h-3 w-3" aria-hidden="true" />
                          )}
                          {q.priority}
                        </span>
                        {q.relatedRequirement && (
                          <span className="rounded border border-[#E5E7EB] bg-[#F7F8FC] px-2 py-0.5 text-xs font-medium text-[#202939]">
                            {q.relatedRequirement}
                          </span>
                        )}
                        {q.userEdited && (
                          <span className="rounded border border-[#E5E7EB] bg-white px-2 py-0.5 text-xs font-medium text-[#475467]">
                            Edited
                          </span>
                        )}
                      </div>

                      {isEditing ? (
                        <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                          <AutoResizeTextarea
                            minRows={2}
                            resizeVertical
                            aria-label={`Clarification question ${idx + 1}`}
                            value={q.question}
                            onChange={(e) => onUpdateQuestion(idx, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                setEditingQuestionKey(null);
                              }
                            }}
                            autoFocus
                            className="w-full rounded-md border border-[#4F4EC0] bg-white px-3 py-2 text-sm leading-relaxed text-[#202939] focus:outline-none focus:ring-2 focus:ring-[#4F4EC0]/25"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingQuestionKey(null)}
                              className="inline-flex items-center gap-1 rounded-md bg-[#4F4EC0] px-2.5 py-1 text-xs font-medium text-white transition hover:bg-[#4342AC]"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Done editing
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p
                          aria-label={`Clarification question ${idx + 1}`}
                          className="w-full min-w-0 whitespace-normal [overflow-wrap:anywhere] text-sm font-medium leading-relaxed text-[#202939]"
                        >
                          {q.question}
                        </p>
                      )}

                      {q.whyItMatters && (
                        <p className="text-xs leading-relaxed text-[#475467]">{q.whyItMatters}</p>
                      )}

                      {q.impactDimensions && q.impactDimensions.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {q.impactDimensions.map((dim) => (
                            <span
                              key={dim}
                              className="rounded bg-[#F7F8FC] px-2 py-0.5 text-xs font-medium text-[#475467] ring-1 ring-[#E5E7EB]"
                            >
                              {DIMENSION_LABELS[dim] || dim}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5 lg:pt-0.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingQuestionKey(isEditing ? null : qKey);
                        }}
                        aria-label={`Edit question ${idx + 1}`}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#202939] transition hover:bg-[#F7F8FC]"
                      >
                        <Pencil className="h-3.5 w-3.5 text-[#475467]" aria-hidden="true" />
                        <span>{isEditing ? 'Close' : 'Edit'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopySingleQuestion(qKey, q.question);
                        }}
                        aria-label={`Copy question ${idx + 1}`}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#475467] transition hover:bg-[#F7F8FC] hover:text-[#202939]"
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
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
                        className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#475467] transition hover:border-[#4F4EC0]/40 hover:text-[#4F4EC0]"
                      >
                        <PanelRightOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Inspect</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveQuestion(idx);
                        }}
                        aria-label={`Remove question ${idx + 1}`}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#475467] transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
