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
    <div className="space-y-1.5 py-3">
      <p className="font-mono text-[10px] font-medium uppercase tracking-widest text-[#666666]">{label}</p>
      <div className="text-xs text-[#111111]">{children}</div>
    </div>
  );
}

export default function PropertiesPanel({
  analysis,
  counts,
  activeProject,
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
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(true);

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
      <div className="divide-y divide-[#E8E8E6]">
        <div className="flex items-center justify-between pb-3">
          <button
            type="button"
            onClick={onClearSelection}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#111111] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Analysis Overview
          </button>
          <span className="rounded border border-[#D2D2CF] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[11px] font-medium text-[#111111]">
            Requirement #{index + 1}
          </span>
        </div>

        <PropertyRow label="Requirement Name">
          <AutoResizeTextarea
            minRows={2}
            aria-label="Inspector requirement description"
            value={item.requirement}
            onChange={(e) => onUpdateRequirement(index, e.target.value)}
            className="w-full rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium leading-relaxed text-[#111111] focus:border-[#111111] focus:outline-none"
          />
          {item.originalRequirement && item.originalRequirement !== item.requirement && (
            <p className="mt-1 text-xs text-[#555555]">Original server text: &ldquo;{item.originalRequirement}&rdquo;</p>
          )}
        </PropertyRow>

        <PropertyRow label="Classification & Semantic Category">
          <div className="space-y-2">
            <select
              aria-label="Inspector requirement classification"
              value={item.classification}
              onChange={(e) => onReclassifyRequirement(index, e.target.value)}
              className="w-full rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#111111] focus:border-[#111111] focus:outline-none"
            >
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="UNCLEAR">UNCLEAR</option>
              <option value="MISSING">MISSING</option>
            </select>
            {item.semanticCategory && (
              <div className="inline-flex rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2 py-0.5 text-[11px] text-[#555555]">
                {SEMANTIC_CATEGORY_LABELS[item.semanticCategory] || item.semanticCategory}
              </div>
            )}
          </div>
        </PropertyRow>

        <PropertyRow label="Source Verification">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1 rounded border border-[#D2D2CF] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[11px] font-medium text-[#111111]">
              {(status === 'VERIFIED' || status === 'POSITION_CORRECTED') && (
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              )}
              {status === 'UNVERIFIED' && <ShieldX className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />}
              {status === 'NOT_APPLICABLE' && <HelpCircle className="h-3.5 w-3.5 text-[#666666]" strokeWidth={1.75} aria-hidden="true" />}
              {VERIFICATION_LABELS[status] || status}
            </span>

            {evidence.sourceQuote ? (
              <div className="break-words rounded border border-[#E8E8E6] bg-[#FFFFFF] p-2.5 font-mono text-xs text-[#111111]">
                &ldquo;{evidence.sourceQuote}&rdquo;
                {evidence.sourceStart != null && evidence.sourceEnd != null && (
                  <p className="mt-1 text-[11px] text-[#666666]">
                    UTF-16 Positions: [{evidence.sourceStart}..{evidence.sourceEnd})
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#555555]">
                {item.classification === 'MISSING'
                  ? 'No source quotation is required because this decision was omitted from the request.'
                  : 'No verbatim quotation recorded.'}
              </p>
            )}

            {evidence.verificationWarning && (
              <p className="rounded border border-dashed border-[#666666] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#333333]">
                {evidence.verificationWarning}
              </p>
            )}
          </div>
        </PropertyRow>

        {item.reason && (
          <PropertyRow label="Reasoning & Explanation">
            <p className="leading-relaxed text-[#555555]">{item.reason}</p>
          </PropertyRow>
        )}

        {isModified && (
          <PropertyRow label="Human Review Status">
            <div className="space-y-2 rounded border border-[#D2D2CF] bg-[#F4F4F2] p-2.5 text-xs text-[#111111]">
              <div className="flex items-start gap-1.5">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#555555]" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {item.editReviewed
                    ? 'Edit marked reviewed; server evidence preserved separately.'
                    : 'Manual edit has not been independently re-verified.'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onToggleEditReviewed(index)}
                className="inline-flex items-center gap-1 rounded border border-[#111111] bg-[#FFFFFF] px-2 py-1 text-xs font-medium text-[#111111] hover:bg-[#111111] hover:text-[#FFFFFF]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                {item.editReviewed ? 'Reviewed' : 'Mark edit reviewed'}
              </button>
            </div>
          </PropertyRow>
        )}

        <div className="pt-3">
          <button
            type="button"
            onClick={() => onRemoveRequirement(index)}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded border border-[#D2D2CF] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#333333] transition hover:border-[#111111] hover:bg-[#F4F4F2] hover:text-[#111111]"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Remove requirement
          </button>
        </div>
      </div>
    );
  };

  const renderQuestionInspector = (q, index) => (
    <div className="divide-y divide-[#E8E8E6]">
      <div className="flex items-center justify-between pb-3">
        <button
          type="button"
          onClick={onClearSelection}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#111111] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Analysis Overview
        </button>
        <span className="rounded border border-[#D2D2CF] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[11px] font-medium text-[#111111]">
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
          className="w-full rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium leading-relaxed text-[#111111] focus:border-[#111111] focus:outline-none"
        />
      </PropertyRow>

      <PropertyRow label="Priority & Related Decision">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${
              q.priority === 'HIGH'
                ? 'border-[#111111] bg-[#111111] text-[#FFFFFF]'
                : q.priority === 'MEDIUM'
                  ? 'border-[#D2D2CF] bg-[#F4F4F2] text-[#111111]'
                  : 'border-[#E8E8E6] bg-[#FFFFFF] text-[#555555]'
            }`}
          >
            {q.priority}
          </span>
          <span className="text-xs text-[#555555]">{q.relatedRequirement}</span>
        </div>
      </PropertyRow>

      {q.whyItMatters && (
        <PropertyRow label="Why It Matters">
          <p className="leading-relaxed text-[#555555]">{q.whyItMatters}</p>
        </PropertyRow>
      )}

      {q.impactIfUnanswered && (
        <PropertyRow label="Impact If Unanswered">
          <p className="leading-relaxed text-[#555555]">{q.impactIfUnanswered}</p>
        </PropertyRow>
      )}

      {q.impactDimensions && q.impactDimensions.length > 0 && (
        <PropertyRow label="Impact Dimensions">
          <div className="flex flex-wrap gap-1.5">
            {q.impactDimensions.map((dim) => (
              <span key={dim} className="rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2 py-0.5 text-[11px] text-[#555555]">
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
          className="inline-flex w-full items-center justify-center gap-1.5 rounded border border-[#E8E8E6] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] transition hover:border-[#111111]"
        >
          {copiedQuestion ? <Check className="h-3.5 w-3.5" strokeWidth={1.75} /> : <Copy className="h-3.5 w-3.5 text-[#555555]" strokeWidth={1.75} />}
          {copiedQuestion ? 'Copied question!' : 'Copy question'}
        </button>
        <button
          type="button"
          onClick={() => onRemoveQuestion(index)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded border border-[#D2D2CF] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#333333] transition hover:border-[#111111] hover:bg-[#F4F4F2]"
        >
          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Remove question
        </button>
      </div>
    </div>
  );

  const renderDeliverableInspector = (del, index) => (
    <div className="divide-y divide-[#E8E8E6]">
      <div className="flex items-center justify-between pb-3">
        <button
          type="button"
          onClick={onClearSelection}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#111111] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Analysis Overview
        </button>
        <span className="rounded border border-[#D2D2CF] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[11px] font-medium text-[#111111]">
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
            className="w-full rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#111111] focus:border-[#111111] focus:outline-none"
          />
          <AutoResizeTextarea
            minRows={2}
            aria-label="Inspector deliverable description"
            value={del.description}
            onChange={(e) => onUpdateDeliverable(index, e.target.value)}
            className="w-full rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#555555] focus:border-[#111111] focus:outline-none"
          />
        </div>
      </PropertyRow>

      <PropertyRow label="Confirmation Status & Review">
        <div className="space-y-2">
          <select
            aria-label="Inspector deliverable status"
            value={del.status || 'To be confirmed'}
            onChange={(e) => onUpdateDeliverableStatus(index, e.target.value)}
            className="w-full rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#111111]"
          >
            <option value="Confirmed">Confirmed</option>
            <option value="To be confirmed">To be confirmed</option>
          </select>
          <label className="flex items-center gap-2 text-xs text-[#111111]">
            <input
              type="checkbox"
              checked={Boolean(del.completed)}
              onChange={() => onToggleDeliverable(index)}
              className="h-3.5 w-3.5 accent-[#111111]"
            />
            Marked reviewed / completed
          </label>
        </div>
      </PropertyRow>

      {del.includedFunctionalFeatures && del.includedFunctionalFeatures.length > 0 && (
        <PropertyRow label="Nested Functional Capabilities">
          <ul className="list-disc space-y-1 pl-4 text-xs text-[#111111]">
            {del.includedFunctionalFeatures.map((feat, idx) => (
              <li key={idx}>{feat}</li>
            ))}
          </ul>
        </PropertyRow>
      )}

      {del.sourceRequirementOrReason && (
        <PropertyRow label="Source Provenance">
          <p className="leading-relaxed text-[#555555]">{del.sourceRequirementOrReason}</p>
        </PropertyRow>
      )}

      <div className="pt-3">
        <button
          type="button"
          onClick={() => onRemoveDeliverable(index)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded border border-[#D2D2CF] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#333333] transition hover:border-[#111111] hover:bg-[#F4F4F2]"
        >
          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Remove deliverable
        </button>
      </div>
    </div>
  );

  const renderOverviewInspector = () => {
    if (!analysis) {
      return (
        <div className="space-y-2.5 text-xs text-[#555555]">
          <div className="flex items-center gap-2 text-[#111111]">
            <Layers className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <p className="font-medium">Contextual Inspector</p>
          </div>
          <p className="leading-relaxed">
            Nothing here yet. Run a client analysis to inspect requirement properties, source offsets, priority
            distribution, and deliverables metadata.
          </p>
        </div>
      );
    }

    const questions = analysis.clarificationQuestions || [];
    const highQuestions = questions.map((q, idx) => ({ q, idx })).filter(({ q }) => q.priority === 'HIGH');
    const mediumCount = questions.filter((q) => q.priority === 'MEDIUM').length;
    const lowCount = questions.filter((q) => q.priority === 'LOW').length;
    const deliverables = analysis.deliverablesChecklist || [];
    const completedDeliverables = deliverables.filter((d) => d.completed).length;

    return (
      <div className="divide-y divide-[#E8E8E6]">
        <div className="pb-3">
          <p className="font-mono text-[10px] uppercase tracking-widest text-[#666666]">Properties</p>
          <h3 className="mt-0.5 text-sm font-medium text-[#111111]">Analysis Overview</h3>
        </div>

        <PropertyRow label="Project">
          <div className="space-y-1">
            <p className="font-medium text-[#111111]">{analysis.resolvedProjectType}</p>
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-[#555555]">
              <span>{activeProject ? `v${activeProject.currentVersionNumber}` : 'Unsaved draft'}</span>
              <span>&bull;</span>
              <span>{activeProject ? 'Saved in this browser' : 'Not yet saved'}</span>
            </div>
            <p className="text-[11px] text-[#666666]">Confidence: {analysis.projectTypeConfidence}</p>
          </div>
        </PropertyRow>

        {counts && (
          <>
            <PropertyRow label="Requirements">
              <div className="grid grid-cols-3 gap-1.5 text-center">
                <div className="rounded border border-[#111111] bg-[#111111] px-2 py-1.5 text-[#FFFFFF]">
                  <p className="text-[10px] opacity-80">Confirmed</p>
                  <p className="font-mono text-sm font-semibold tabular-nums">{counts.confirmed}</p>
                </div>
                <div className="rounded border border-[#D2D2CF] bg-[#FFFFFF] px-2 py-1.5">
                  <p className="text-[10px] text-[#555555]">Unclear</p>
                  <p className="font-mono text-sm font-semibold tabular-nums text-[#111111]">{counts.unclear}</p>
                </div>
                <div className="rounded border border-dashed border-[#666666] bg-[#FFFFFF] px-2 py-1.5">
                  <p className="text-[10px] text-[#555555]">Missing</p>
                  <p className="font-mono text-sm font-semibold tabular-nums text-[#111111]">{counts.missing}</p>
                </div>
              </div>
            </PropertyRow>

            <PropertyRow label="Source Evidence">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#555555]">Verified quotes</span>
                <span className="font-mono font-medium text-[#111111]">{counts.verified}</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-xs">
                <span className="text-[#555555]">Unverified</span>
                <span className="font-mono font-medium text-[#111111]">{counts.unverified}</span>
              </div>
            </PropertyRow>
          </>
        )}

        <PropertyRow label="Clarifications">
          <div className="flex items-center justify-between text-xs text-[#555555]">
            <span>High / Medium / Low</span>
            <span className="font-mono font-medium text-[#111111]">
              {highQuestions.length} / {mediumCount} / {lowCount}
            </span>
          </div>
        </PropertyRow>

        <PropertyRow label="Deliverables">
          <div className="flex items-center justify-between text-xs text-[#555555]">
            <span>Completed / Remaining</span>
            <span className="font-mono font-medium text-[#111111]">
              {completedDeliverables} / {Math.max(0, deliverables.length - completedDeliverables)}
            </span>
          </div>
        </PropertyRow>

        <div className="py-3">
          <button
            type="button"
            onClick={() => setShowMissingSummary((prev) => !prev)}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="font-mono text-[10px] font-medium uppercase tracking-widest text-[#666666]">
              Missing Checks ({analysis.missingInformationChecklist.length})
            </span>
            {showMissingSummary ? (
              <ChevronDown className="h-3.5 w-3.5 text-[#666666]" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-[#666666]" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
          {showMissingSummary && (
            <ul className="mt-2 space-y-1.5 text-xs text-[#555555]">
              {analysis.missingInformationChecklist.slice(0, 5).map((m) => (
                <li key={m.id} className="whitespace-normal [overflow-wrap:anywhere]">
                  &bull; {m.topic}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="py-3">
          <button
            type="button"
            onClick={() => setShowHighQuestions((prev) => !prev)}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="font-mono text-[10px] font-medium uppercase tracking-widest text-[#666666]">
              Key HIGH Questions ({highQuestions.length})
            </span>
            {showHighQuestions ? (
              <ChevronDown className="h-3.5 w-3.5 text-[#666666]" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-[#666666]" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
          {showHighQuestions && (
            <div className="mt-2">
              {highQuestions.length === 0 ? (
                <p className="text-xs text-[#555555]">
                  {questions.length > 0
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
                      className="block w-full whitespace-normal [overflow-wrap:anywhere] rounded border border-[#E8E8E6] bg-[#FFFFFF] p-2 text-left text-xs leading-snug text-[#111111] transition hover:border-[#111111]"
                    >
                      <span className="font-mono text-[10px] font-semibold uppercase">[HIGH]</span> {q.question}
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
        className={`hidden transition-[width] duration-200 xl:sticky xl:top-14 xl:block xl:h-[calc(100vh-3.5rem)] xl:shrink-0 xl:border-l xl:border-[#E8E8E6] xl:bg-[#FAFAFA] ${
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
              className="rounded border border-[#E8E8E6] bg-[#FFFFFF] p-1.5 text-[#555555] transition hover:border-[#111111] hover:text-[#111111]"
            >
              <PanelRightOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        ) : (
          !isDrawerOpen && (
            <>
              <div className="flex items-center justify-between border-b border-[#E8E8E6] px-4 py-2.5">
                <span className="font-mono text-[10px] font-medium uppercase tracking-widest text-[#666666]">
                  Inspector
                </span>
                <button
                  type="button"
                  onClick={() => setIsDesktopCollapsed(true)}
                  aria-label="Collapse properties panel"
                  title="Collapse properties panel"
                  className="rounded p-1 text-[#666666] transition hover:bg-[#F4F4F2] hover:text-[#111111]"
                >
                  <PanelRightClose className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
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
          <div className="fixed inset-0 bg-[#111111]/35" onClick={onCloseDrawer} />
          <div className="relative z-10 h-full w-full max-w-sm overflow-y-auto border-l border-[#E8E8E6] bg-[#FAFAFA] shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E8E8E6] bg-[#FFFFFF] px-4 py-2.5">
              <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#111111]">
                Inspector
              </span>
              <button
                type="button"
                onClick={onCloseDrawer}
                aria-label="Close properties panel"
                className="rounded p-1 text-[#555555] hover:bg-[#F4F4F2] hover:text-[#111111]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
            {body}
          </div>
        </div>
      )}
    </>
  );
}
