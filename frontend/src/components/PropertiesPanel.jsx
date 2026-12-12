import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  HelpCircle,
  Layers,
  PanelRightClose,
  PanelRightOpen,
  ShieldCheck,
  ShieldX,
  Trash2,
  X,
} from 'lucide-react';
import { copyTextToClipboard } from '../utils/clipboard';
import AutoResizeTextarea from './AutoResizeTextarea';

const SEMANTIC_CATEGORY_LABELS = {
  PRIMARY_PROJECT_DELIVERABLE: 'Primary Project Deliverable',
  BUSINESS_CONTEXT: 'Business Context',
  FUNCTIONAL_REQUIREMENT: 'Functional Requirement',
  TARGET_AUDIENCE: 'Target Audience',
  DESIGN_REQUIREMENT: 'Design Requirement',
  TECHNICAL_CONSTRAINT: 'Technical Constraint',
  TIMELINE_REQUIREMENT: 'Timeline Requirement',
  RESPONSIBILITY_DEPENDENCY: 'Responsibility / Dependency',
  MISSING_DECISION: 'Missing Decision',
};

const VERIFICATION_LABELS = {
  VERIFIED: 'VERIFIED',
  POSITION_CORRECTED: 'POSITION CORRECTED',
  UNVERIFIED: 'UNVERIFIED',
  NOT_APPLICABLE: 'NO QUOTE REQUIRED',
};

const DIMENSION_LABELS = {
  PROJECT_SCOPE: 'Project scope',
  TECHNICAL_ARCHITECTURE: 'Technical architecture',
  DEVELOPMENT_EFFORT: 'Development effort',
  DELIVERY_TIMELINE: 'Delivery timeline',
  ACCEPTANCE_CRITERIA: 'Acceptance criteria',
};

function PropertyRow({ label, children }) {
  return (
    <div className="space-y-1 py-2.5">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#596579]">{label}</p>
      <div className="text-xs text-[#202939]">{children}</div>
    </div>
  );
}

export default function PropertiesPanel({
  analysis,
  counts,
  selectedItem,
  onClearSelection,
  onSelectQuestion,
  onUpdateRequirement,
  onReclassifyRequirement,
  onToggleEditReviewed,
  onRemoveRequirement,
  onUpdateQuestion,
  onRemoveQuestion,
  onUpdateDeliverableTitle,
  onUpdateDeliverable,
  onUpdateDeliverableStatus,
  onToggleDeliverable,
  onRemoveDeliverable,
  isDrawerOpen,
  onCloseDrawer,
}) {
  const [copiedQuestion, setCopiedQuestion] = useState(false);
  const [showMissingSummary, setShowMissingSummary] = useState(false);
  const [showHighQuestions, setShowHighQuestions] = useState(true);
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(false);

  const selectedRequirement =
    selectedItem?.type === 'requirement' && analysis?.requirements?.[selectedItem.index]
      ? analysis.requirements[selectedItem.index]
      : null;

  const selectedQuestion =
    selectedItem?.type === 'question' && analysis?.clarificationQuestions?.[selectedItem.index]
      ? analysis.clarificationQuestions[selectedItem.index]
      : null;

  const selectedDeliverable =
    selectedItem?.type === 'deliverable' && analysis?.deliverablesChecklist?.[selectedItem.index]
      ? analysis.deliverablesChecklist[selectedItem.index]
      : null;

  const handleCopyQuestion = async (questionText) => {
    const ok = await copyTextToClipboard(questionText);
    if (ok) {
      setCopiedQuestion(true);
      setTimeout(() => setCopiedQuestion(false), 1800);
    }
  };

  const renderRequirementInspector = (item, index) => {
    const evidence = item.sourceEvidence || {};
    const status = evidence.verificationStatus || 'UNVERIFIED';
    const isModified = Boolean(item.userEditedText || item.userReclassified || item.userEdited);

    return (
      <div className="divide-y divide-[#E5E7EB]">
        <div className="flex items-center justify-between pb-3">
          <button
            type="button"
            onClick={onClearSelection}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#4F4EC0] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Analysis Overview
          </button>
          <span className="rounded bg-[#F0F0FF] px-2 py-0.5 text-xs font-semibold text-[#4F4EC0]">
            Requirement #{index + 1}
          </span>
        </div>

        <PropertyRow label="Requirement Name">
          <AutoResizeTextarea
            minRows={2}
            aria-label="Inspector requirement description"
            value={item.requirement}
            onChange={(e) => onUpdateRequirement(index, e.target.value)}
            className="w-full rounded-md border border-[#E5E7EB] bg-[#F7F8FC]/60 px-2.5 py-1.5 text-xs font-medium leading-relaxed text-[#202939] focus:border-[#4F4EC0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F4EC0]/20"
          />
          {item.originalRequirement && item.originalRequirement !== item.requirement && (
            <p className="mt-1 text-xs text-[#475467]">Original server text: &ldquo;{item.originalRequirement}&rdquo;</p>
          )}
        </PropertyRow>

        <PropertyRow label="Classification & Semantic Category">
          <div className="space-y-2">
            <select
              aria-label="Inspector requirement classification"
              value={item.classification}
              onChange={(e) => onReclassifyRequirement(index, e.target.value)}
              className="w-full rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#202939] focus:border-[#4F4EC0] focus:outline-none"
            >
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="UNCLEAR">UNCLEAR</option>
              <option value="MISSING">MISSING</option>
            </select>
            {item.semanticCategory && (
              <div className="inline-flex rounded border border-[#4F4EC0]/30 bg-[#F0F0FF] px-2 py-0.5 text-xs font-medium text-[#4F4EC0]">
                {SEMANTIC_CATEGORY_LABELS[item.semanticCategory] || item.semanticCategory}
              </div>
            )}
          </div>
        </PropertyRow>

        <PropertyRow label="Source Verification">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1 rounded border border-[#E5E7EB] bg-[#F7F8FC] px-2 py-0.5 text-xs font-semibold text-[#202939]">
              {(status === 'VERIFIED' || status === 'POSITION_CORRECTED') && (
                <ShieldCheck className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
              )}
              {status === 'UNVERIFIED' && <ShieldX className="h-3.5 w-3.5 text-rose-700" aria-hidden="true" />}
              {status === 'NOT_APPLICABLE' && <HelpCircle className="h-3.5 w-3.5 text-[#475467]" aria-hidden="true" />}
              {VERIFICATION_LABELS[status] || status}
            </span>

            {evidence.sourceQuote ? (
              <div className="break-words rounded-md border border-[#E5E7EB] bg-[#F7F8FC] p-2.5 font-mono text-xs text-[#202939]">
                &ldquo;{evidence.sourceQuote}&rdquo;
                {evidence.sourceStart != null && evidence.sourceEnd != null && (
                  <p className="mt-1 text-xs text-[#596579]">
                    UTF-16 Positions: [{evidence.sourceStart}..{evidence.sourceEnd})
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#475467]">
                {item.classification === 'MISSING'
                  ? 'No source quotation is required because this decision was omitted from the request.'
                  : 'No verbatim quotation recorded.'}
              </p>
            )}

            {evidence.verificationWarning && (
              <p className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-800">
                {evidence.verificationWarning}
              </p>
            )}
          </div>
        </PropertyRow>

        {item.reason && (
          <PropertyRow label="Reasoning & Explanation">
            <p className="leading-relaxed text-[#475467]">{item.reason}</p>
          </PropertyRow>
        )}

        {isModified && (
          <PropertyRow label="Human Review Status">
            <div className="space-y-2 rounded-md border border-amber-200 bg-[#FFF2D6]/60 p-2.5 text-xs text-amber-950">
              <div className="flex items-start gap-1.5">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                <span>
                  {item.editReviewed
                    ? 'Edit marked reviewed; server evidence preserved separately.'
                    : 'Manual edit has not been independently re-verified.'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onToggleEditReviewed(index)}
                className="inline-flex items-center gap-1 rounded border border-amber-300 bg-white px-2 py-1 text-xs font-medium text-amber-900 hover:bg-amber-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {item.editReviewed ? 'Reviewed' : 'Mark edit reviewed'}
              </button>
            </div>
          </PropertyRow>
        )}

        <div className="pt-3">
          <button
            type="button"
            onClick={() => onRemoveRequirement(index)}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-rose-200 bg-rose-50/70 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Remove requirement
          </button>
        </div>
      </div>
    );
  };

  const renderQuestionInspector = (q, index) => (
    <div className="divide-y divide-[#E5E7EB]">
      <div className="flex items-center justify-between pb-3">
        <button
          type="button"
          onClick={onClearSelection}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#4F4EC0] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Analysis Overview
        </button>
        <span className="rounded bg-[#F0F0FF] px-2 py-0.5 text-xs font-semibold text-[#4F4EC0]">
          Question #{index + 1}
        </span>
      </div>

      <PropertyRow label="Clarification Question">
        <AutoResizeTextarea
          minRows={3}
          resizeVertical
          aria-label="Inspector clarification question"
          value={q.question}
          onChange={(e) => onUpdateQuestion(index, e.target.value)}
          className="w-full rounded-md border border-[#E5E7EB] bg-[#F7F8FC]/60 px-2.5 py-1.5 text-xs font-medium leading-relaxed text-[#202939] focus:border-[#4F4EC0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F4EC0]/20"
        />
      </PropertyRow>

      <PropertyRow label="Priority & Related Decision">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded border px-2 py-0.5 text-xs font-semibold ${
              q.priority === 'HIGH'
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : q.priority === 'MEDIUM'
                  ? 'border-amber-200 bg-[#FFF2D6] text-amber-900'
                  : 'border-[#E5E7EB] bg-[#F7F8FC] text-[#475467]'
            }`}
          >
            {q.priority}
          </span>
          <span className="text-xs text-[#475467]">{q.relatedRequirement}</span>
        </div>
      </PropertyRow>

      {q.whyItMatters && (
        <PropertyRow label="Why It Matters">
          <p className="leading-relaxed text-[#475467]">{q.whyItMatters}</p>
        </PropertyRow>
      )}

      {q.impactIfUnanswered && (
        <PropertyRow label="Impact If Unanswered">
          <p className="leading-relaxed text-[#475467]">{q.impactIfUnanswered}</p>
        </PropertyRow>
      )}

      {q.impactDimensions && q.impactDimensions.length > 0 && (
        <PropertyRow label="Impact Dimensions">
          <div className="flex flex-wrap gap-1.5">
            {q.impactDimensions.map((dim) => (
              <span key={dim} className="rounded bg-[#F7F8FC] px-2 py-0.5 text-xs font-medium text-[#475467] ring-1 ring-[#E5E7EB]">
                {DIMENSION_LABELS[dim] || dim}
              </span>
            ))}
          </div>
        </PropertyRow>
      )}

      <div className="flex flex-col gap-2 pt-3">
        <button
          type="button"
          onClick={() => handleCopyQuestion(q.question)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#202939] transition hover:bg-[#F7F8FC]"
        >
          {copiedQuestion ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5 text-[#475467]" />}
          {copiedQuestion ? 'Copied question!' : 'Copy question'}
        </button>
        <button
          type="button"
          onClick={() => onRemoveQuestion(index)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-rose-200 bg-rose-50/70 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          Remove question
        </button>
      </div>
    </div>
  );

  const renderDeliverableInspector = (del, index) => (
    <div className="divide-y divide-[#E5E7EB]">
      <div className="flex items-center justify-between pb-3">
        <button
          type="button"
          onClick={onClearSelection}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#4F4EC0] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Analysis Overview
        </button>
        <span className="rounded bg-[#F0F0FF] px-2 py-0.5 text-xs font-semibold text-[#4F4EC0]">
          Deliverable #{index + 1}
        </span>
      </div>

      <PropertyRow label="Deliverable Title & Description">
        <div className="space-y-2">
          <AutoResizeTextarea
            minRows={1}
            aria-label="Inspector deliverable title"
            value={del.title || del.description}
            onChange={(e) => onUpdateDeliverableTitle(index, e.target.value)}
            className="w-full rounded-md border border-[#E5E7EB] bg-[#F7F8FC]/60 px-2.5 py-1.5 text-xs font-medium text-[#202939] focus:border-[#4F4EC0] focus:bg-white focus:outline-none"
          />
          <AutoResizeTextarea
            minRows={2}
            aria-label="Inspector deliverable description"
            value={del.description}
            onChange={(e) => onUpdateDeliverable(index, e.target.value)}
            className="w-full rounded-md border border-[#E5E7EB] bg-[#F7F8FC]/60 px-2.5 py-1.5 text-xs text-[#475467] focus:border-[#4F4EC0] focus:bg-white focus:outline-none"
          />
        </div>
      </PropertyRow>

      <PropertyRow label="Confirmation Status & Review">
        <div className="space-y-2">
          <select
            aria-label="Inspector deliverable status"
            value={del.status || 'To be confirmed'}
            onChange={(e) => onUpdateDeliverableStatus(index, e.target.value)}
            className="w-full rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#202939]"
          >
            <option value="Confirmed">Confirmed</option>
            <option value="To be confirmed">To be confirmed</option>
          </select>
          <label className="flex items-center gap-2 text-xs text-[#202939]">
            <input
              type="checkbox"
              checked={Boolean(del.completed)}
              onChange={() => onToggleDeliverable(index)}
              className="h-3.5 w-3.5 rounded border-[#E5E7EB]"
            />
            Marked reviewed / completed
          </label>
        </div>
      </PropertyRow>

      {del.includedFunctionalFeatures && del.includedFunctionalFeatures.length > 0 && (
        <PropertyRow label="Nested Functional Capabilities">
          <ul className="list-disc space-y-1 pl-4 text-xs text-[#202939]">
            {del.includedFunctionalFeatures.map((feat, idx) => (
              <li key={idx}>{feat}</li>
            ))}
          </ul>
        </PropertyRow>
      )}

      {del.sourceRequirementOrReason && (
        <PropertyRow label="Source Provenance">
          <p className="leading-relaxed text-[#475467]">{del.sourceRequirementOrReason}</p>
        </PropertyRow>
      )}

      <div className="pt-3">
        <button
          type="button"
          onClick={() => onRemoveDeliverable(index)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-rose-200 bg-rose-50/70 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          Remove deliverable
        </button>
      </div>
    </div>
  );

  const renderOverviewInspector = () => {
    if (!analysis) {
      return (
        <div className="space-y-3 text-xs text-[#475467]">
          <div className="flex items-center gap-2 text-[#202939]">
            <Layers className="h-4 w-4 text-[#4F4EC0]" aria-hidden="true" />
            <p className="font-semibold">Contextual Inspector</p>
          </div>
          <p className="leading-relaxed">
            Submit a client project request to inspect source verification evidence, requirement properties, question
            impact dimensions, and deliverable provenance here.
          </p>
        </div>
      );
    }

    const highQuestions = (analysis.clarificationQuestions || [])
      .map((q, idx) => ({ q, idx }))
      .filter(({ q }) => q.priority === 'HIGH');

    return (
      <div className="divide-y divide-[#E5E7EB]">
        <div className="pb-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#596579]">Properties</p>
          <h3 className="mt-0.5 text-sm font-semibold text-[#202939]">Analysis Overview</h3>
        </div>

        <PropertyRow label="Project Category">
          <p className="font-medium text-[#202939]">{analysis.resolvedProjectType}</p>
          <p className="mt-0.5 text-xs text-[#475467]">Confidence: {analysis.projectTypeConfidence}</p>
        </PropertyRow>

        <PropertyRow label="Target Audience">
          <p className="text-[#202939]">{analysis.brief?.targetUsers || 'To be confirmed.'}</p>
        </PropertyRow>

        {counts && (
          <PropertyRow label="Requirement Distribution">
            <div className="grid grid-cols-2 gap-1.5 pt-0.5">
              <div className="rounded-md border border-emerald-200 bg-[#DFF4E8]/60 px-2.5 py-1.5">
                <p className="text-xs font-medium text-emerald-900">Confirmed</p>
                <p className="text-sm font-semibold tabular-nums text-emerald-950">{counts.confirmed}</p>
              </div>
              <div className="rounded-md border border-amber-200 bg-[#FFF2D6]/70 px-2.5 py-1.5">
                <p className="text-xs font-medium text-amber-900">Unclear</p>
                <p className="text-sm font-semibold tabular-nums text-amber-950">{counts.unclear}</p>
              </div>
              <div className="rounded-md border border-[#E5E7EB] bg-[#F7F8FC] px-2.5 py-1.5">
                <p className="text-xs font-medium text-[#475467]">Missing</p>
                <p className="text-sm font-semibold tabular-nums text-[#202939]">{counts.missing}</p>
              </div>
              <div className="rounded-md border border-sky-200 bg-[#EFF6FF] px-2.5 py-1.5">
                <p className="text-xs font-medium text-[#1D4ED8]">Verified Quotes</p>
                <p className="text-sm font-semibold tabular-nums text-[#1D4ED8]">{counts.verified}</p>
              </div>
            </div>
            {counts.unverified > 0 && (
              <p className="mt-1.5 text-xs font-medium text-rose-700">
                {counts.unverified} unverified quotation{counts.unverified > 1 ? 's' : ''} require review.
              </p>
            )}
          </PropertyRow>
        )}

        <div className="py-2.5">
          <button
            type="button"
            onClick={() => setShowMissingSummary((prev) => !prev)}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="text-xs font-semibold uppercase tracking-wider text-[#596579]">
              Missing Checks ({analysis.missingInformationChecklist.length})
            </span>
            {showMissingSummary ? (
              <ChevronDown className="h-4 w-4 text-[#596579]" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-4 w-4 text-[#596579]" aria-hidden="true" />
            )}
          </button>
          {showMissingSummary && (
            <ul className="mt-2 space-y-1.5 text-xs text-[#475467]">
              {analysis.missingInformationChecklist.slice(0, 5).map((m) => (
                <li key={m.id} className="whitespace-normal [overflow-wrap:anywhere]">
                  &bull; {m.topic}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="py-2.5">
          <button
            type="button"
            onClick={() => setShowHighQuestions((prev) => !prev)}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="text-xs font-semibold uppercase tracking-wider text-[#596579]">
              Key HIGH Questions ({highQuestions.length})
            </span>
            {showHighQuestions ? (
              <ChevronDown className="h-4 w-4 text-[#596579]" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-4 w-4 text-[#596579]" aria-hidden="true" />
            )}
          </button>
          {showHighQuestions && (
            <div className="mt-2">
              {highQuestions.length === 0 ? (
                <p className="text-xs text-[#475467]">
                  {(analysis.clarificationQuestions || []).length > 0
                    ? 'Select any clarification question to inspect priority and impact details.'
                    : 'No open clarification questions.'}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {highQuestions.slice(0, 3).map(({ q, idx }) => (
                    <button
                      key={q.id || idx}
                      type="button"
                      onClick={() => onSelectQuestion?.(idx)}
                      className="block w-full whitespace-normal [overflow-wrap:anywhere] rounded-md border border-[#E5E7EB] bg-[#F7F8FC] p-2 text-left text-xs leading-snug text-[#202939] transition hover:border-[#4F4EC0]/40 hover:bg-[#F0F0FF]/50"
                    >
                      <span className="font-semibold text-rose-700">[HIGH]</span> {q.question}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const body = (
    <div className="p-4">
      {selectedRequirement
        ? renderRequirementInspector(selectedRequirement, selectedItem.index)
        : selectedQuestion
          ? renderQuestionInspector(selectedQuestion, selectedItem.index)
          : selectedDeliverable
            ? renderDeliverableInspector(selectedDeliverable, selectedItem.index)
            : renderOverviewInspector()}
    </div>
  );

  return (
    <>
      <aside
        aria-label="Properties Inspector"
        className={`hidden xl:sticky xl:top-14 xl:block xl:h-[calc(100vh-3.5rem)] xl:shrink-0 xl:border-l xl:border-[#E5E7EB] xl:bg-white ${
          isDesktopCollapsed ? 'xl:w-12 xl:overflow-hidden' : 'xl:w-80 xl:overflow-y-auto'
        }`}
      >
        {isDesktopCollapsed ? (
          <div className="flex h-full flex-col items-center py-3">
            <button
              type="button"
              onClick={() => setIsDesktopCollapsed(false)}
              aria-label="Expand properties panel"
              title="Expand properties panel"
              className="rounded-md border border-[#E5E7EB] bg-white p-1.5 text-[#475467] transition hover:bg-[#F7F8FC] hover:text-[#202939]"
            >
              <PanelRightOpen className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          !isDrawerOpen && (
            <>
              <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#596579]">Inspector</span>
                <button
                  type="button"
                  onClick={() => setIsDesktopCollapsed(true)}
                  aria-label="Collapse properties panel"
                  title="Collapse properties panel"
                  className="rounded-md p-1 text-[#596579] transition hover:bg-[#F7F8FC] hover:text-[#202939]"
                >
                  <PanelRightClose className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              {body}
            </>
          )
        )}
      </aside>

      {isDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end xl:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Properties Inspector"
        >
          <div className="fixed inset-0 bg-[#202939]/30 backdrop-blur-[1px]" onClick={onCloseDrawer} />
          <div className="relative z-10 h-full w-full max-w-sm overflow-y-auto border-l border-[#E5E7EB] bg-white shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E5E7EB] bg-white px-4 py-2.5">
              <span className="text-xs font-semibold text-[#202939]">Properties Panel</span>
              <button
                type="button"
                onClick={onCloseDrawer}
                aria-label="Close properties panel"
                className="rounded-md p-1 text-[#475467] hover:bg-[#F7F8FC] hover:text-[#202939]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {body}
          </div>
        </div>
      )}
    </>
  );
}
