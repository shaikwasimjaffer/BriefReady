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
  HIGH: 'border-[#111111] bg-[#111111] text-[#FFFFFF]',
  MEDIUM: 'border-[#8C8F8C] bg-[#E7E8E6] text-[#111111]',
  LOW: 'border-dashed border-[#C6C9C6] bg-[#FAFAFA] text-[#555555]',
};

const DECISION_CATEGORY_LABELS = {
  IMPORTANT_IMPLEMENTATION_DECISION: 'Important decision',
  CONDITIONAL_DECISION: 'Conditional decision',
  OPTIONAL_SCOPE_DECISION: 'Optional scope decision',
};

const DECISION_CATEGORY_STYLES = {
  IMPORTANT_IMPLEMENTATION_DECISION: 'border-[#111111] bg-[#FFFFFF] text-[#111111]',
  CONDITIONAL_DECISION: 'border-[#D2D2CF] bg-[#F4F4F2] text-[#111111]',
  OPTIONAL_SCOPE_DECISION: 'border-[#E8E8E6] bg-[#FAFAFA] text-[#555555]',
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
  const [questionEditError, setQuestionEditError] = useState('');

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
      className={`scroll-mt-20 space-y-3 ${extraClassName}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-[#111111]" strokeWidth={1.75} aria-hidden="true" />
          <h2 id="missing-checklist-heading" className="text-base font-medium tracking-tight text-[#111111]">
            Information gaps
          </h2>
        </div>
        <span className="rounded border border-[#E8E8E6] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[11px] text-[#555555]">
          {missingChecklist.length} project-type checks
        </span>
      </div>

      {missingChecklist.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[#E8E8E6] p-4 text-sm text-[#555555]">
          No additional missing project decisions detected.
        </p>
      ) : (
        <div className="divide-y divide-[#E8E8E6] overflow-hidden rounded-lg border border-[#E8E8E6] bg-[#FFFFFF]">
          {groupedMissing.map((group) => (
            <div key={group.groupName}>
              <div className="border-b border-[#E8E8E6] bg-[#FAFAFA] px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider text-[#555555] sm:px-5">
                {group.groupName}
              </div>
              <div className="divide-y divide-[#E8E8E6]">
                {group.items.map((item) => {
                  const categoryKey = item.decisionCategory || 'CONDITIONAL_DECISION';
                  return (
                    <div key={item.id} className="px-4 py-3 sm:px-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="text-sm font-medium text-[#111111]">{item.topic}</p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                              DECISION_CATEGORY_STYLES[categoryKey] || DECISION_CATEGORY_STYLES.CONDITIONAL_DECISION
                            }`}
                          >
                            {DECISION_CATEGORY_LABELS[categoryKey] || categoryKey}
                          </span>
                          <span className="rounded border border-[#E8E8E6] bg-[#FAFAFA] px-2 py-0.5 text-[11px] text-[#555555]">
                            {item.status || 'To be confirmed.'}
                          </span>
                        </div>
                      </div>
                      {item.explanation && (
                        <p className="mt-1 text-xs leading-relaxed text-[#555555]">{item.explanation}</p>
                      )}
                      {item.whyItMatters && (
                        <p className="mt-1 text-xs text-[#555555]">
                          <span className="font-medium text-[#111111]">Impact:</span> {item.whyItMatters}
                        </p>
                      )}
                      {item.relevantDimensions && item.relevantDimensions.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {item.relevantDimensions.map((dim) => (
                            <span
                              key={dim}
                              className="rounded border border-[#E8E8E6] bg-[#FAFAFA] px-2 py-0.5 text-[11px] text-[#555555]"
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
    <div className="space-y-8 border-b border-[#E8E8E6] pb-8">
      {!hasVagueExpressions ? (
        <div className="space-y-6">
          <div
            id="vague-expressions-section"
            role="status"
            aria-labelledby="vague-expressions-heading"
            className="scroll-mt-20 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E8E8E6] bg-[#FAFAFA] px-4 py-2.5 sm:px-5"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#111111]" strokeWidth={1.75} aria-hidden="true" />
              <h2 id="vague-expressions-heading" className="text-xs font-medium text-[#111111]">
                No unclear expressions detected in this request.
              </h2>
            </div>
            <span className="rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[11px] text-[#555555]">
              0 flagged
            </span>
          </div>

          {missingSectionNode()}
        </div>
      ) : (
        <div className="space-y-8">
          <section
            id="vague-expressions-section"
            aria-labelledby="vague-expressions-heading"
            className="scroll-mt-20 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquareQuote className="h-4 w-4 text-[#111111]" strokeWidth={1.75} aria-hidden="true" />
                <h2 id="vague-expressions-heading" className="text-base font-medium tracking-tight text-[#111111]">
                  Vague &amp; Ambiguous Expressions
                </h2>
              </div>
              <span className="rounded border border-[#E8E8E6] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[11px] text-[#555555]">
                {vagueExpressions.length} flagged
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {vagueExpressions.map((item, idx) => (
                <div
                  key={`${item.phrase}-${idx}`}
                  className="rounded-lg border border-[#E8E8E6] bg-[#FAFAFA] p-3.5"
                >
                  <span className="inline-block rounded border border-[#D2D2CF] bg-[#FFFFFF] px-2 py-0.5 font-mono text-xs font-medium text-[#111111]">
                    &ldquo;{item.phrase}&rdquo;
                  </span>
                  <p className="mt-2 text-xs leading-relaxed text-[#111111]">{item.whyUnclear}</p>
                  {item.clarificationDirection && (
                    <p className="mt-1.5 text-xs leading-relaxed text-[#555555]">
                      <span className="font-medium text-[#111111]">Suggested clarification:</span>{' '}
                      {item.clarificationDirection}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>

          {missingSectionNode()}
        </div>
      )}

      <section
        id="questions-section"
        aria-labelledby="questions-heading"
        className="scroll-mt-20 space-y-3"
      >
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="questions-heading" className="text-base font-medium tracking-tight text-[#111111]">
              Questions for the client
            </h2>
            <p className="text-xs text-[#555555]">
              Prioritised by impact on scope, architecture, effort, timeline, and acceptance.
            </p>
          </div>
          <span className="self-start rounded border border-[#E8E8E6] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[11px] text-[#555555] sm:self-center">
            {clarificationQuestions.length} questions
          </span>
        </div>

        {clarificationQuestions.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[#E8E8E6] p-4 text-sm text-[#555555]">
            No clarification questions remain.
          </p>
        ) : (
          <div className="divide-y divide-[#E8E8E6] overflow-hidden rounded-lg border border-[#E8E8E6] bg-[#FFFFFF]">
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
                    isSelected ? 'border-l-2 border-l-[#111111] bg-[#FAFAFA]' : 'hover:bg-[#FAFAFA]'
                  }`}
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider ${
                            PRIORITY_STYLES[q.priority] || PRIORITY_STYLES.LOW
                          }`}
                        >
                          {q.priority === 'HIGH' && <AlertTriangle className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />}
                          {q.priority === 'MEDIUM' && <AlertCircle className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />}
                          {q.priority !== 'HIGH' && q.priority !== 'MEDIUM' && (
                            <HelpCircle className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                          )}
                          {q.priority} PRIORITY
                        </span>
                        {q.relatedRequirement && (
                          <span className="rounded border border-[#E8E8E6] bg-[#FAFAFA] px-2 py-0.5 text-[11px] text-[#555555]">
                            {q.relatedRequirement}
                          </span>
                        )}
                        {q.userEdited && (
                          <span className="rounded border border-[#D2D2CF] bg-[#FFFFFF] px-2 py-0.5 text-[11px] text-[#111111]">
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
                            onChange={(e) => {
                              if (questionEditError) setQuestionEditError('');
                              onUpdateQuestion(idx, e.target.value);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape' && (q.question || '').trim()) {
                                setQuestionEditError('');
                                setEditingQuestionKey(null);
                              }
                            }}
                            autoFocus
                            className="w-full rounded border border-[#111111] bg-[#FFFFFF] px-3 py-2 text-sm leading-relaxed text-[#111111] focus:outline-none"
                          />
                          {questionEditError && (
                            <p role="alert" className="text-xs font-medium text-[#111111]">
                              {questionEditError}
                            </p>
                          )}
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (!(q.question || '').trim()) {
                                  setQuestionEditError('Enter a clarification question or click Remove.');
                                  return;
                                }
                                setQuestionEditError('');
                                setEditingQuestionKey(null);
                              }}
                              className="inline-flex items-center gap-1 rounded bg-[#111111] px-2.5 py-1 text-xs font-medium text-[#FFFFFF] transition hover:bg-[#292929]"
                            >
                              <Check className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                              Done editing
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p
                          aria-label={`Clarification question ${idx + 1}`}
                          className="w-full min-w-0 whitespace-normal [overflow-wrap:anywhere] text-sm font-medium leading-relaxed text-[#111111]"
                        >
                          {q.question}
                        </p>
                      )}

                      {q.whyItMatters && (
                        <p className="text-xs leading-relaxed text-[#555555]">{q.whyItMatters}</p>
                      )}

                      {q.impactDimensions && q.impactDimensions.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {q.impactDimensions.map((dim) => (
                            <span
                              key={dim}
                              className="rounded border border-[#E8E8E6] bg-[#FAFAFA] px-2 py-0.5 text-[11px] text-[#555555]"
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
                          if (isEditing && !(q.question || '').trim()) {
                            setQuestionEditError('Enter a clarification question or click Remove.');
                            return;
                          }
                          setQuestionEditError('');
                          setEditingQuestionKey(isEditing ? null : qKey);
                        }}
                        aria-label={`Edit question ${idx + 1}`}
                        className="inline-flex items-center gap-1 rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#555555] transition hover:border-[#111111] hover:text-[#111111]"
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>{isEditing ? 'Close' : 'Edit'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopySingleQuestion(qKey, q.question);
                        }}
                        aria-label={`Copy question ${idx + 1}`}
                        className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs transition ${
                          isCopied
                            ? 'border-[#111111] bg-[#111111] font-medium text-[#FFFFFF]'
                            : 'border-[#E8E8E6] bg-[#FFFFFF] text-[#555555] hover:border-[#111111] hover:text-[#111111]'
                        }`}
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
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
                        className="inline-flex items-center gap-1 rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#555555] transition hover:border-[#111111] hover:text-[#111111]"
                      >
                        <PanelRightOpen className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>Inspect</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveQuestion(idx);
                        }}
                        aria-label={`Remove question ${idx + 1}`}
                        className="inline-flex items-center gap-1 rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#555555] transition hover:border-[#111111] hover:text-[#111111]"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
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
