import { useLayoutEffect, useRef } from 'react';
import { AlertTriangle, FileEdit, RefreshCw } from 'lucide-react';

function AutoResizeTextarea({ id, value, onChange, className, minRows = 2 }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    if (el.scrollHeight > 0) {
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [value]);

  return (
    <textarea
      ref={ref}
      id={id}
      rows={minRows}
      value={value}
      onChange={onChange}
      className={`${className} resize-none overflow-hidden`}
    />
  );
}

function ListFieldEditor({ id, label, items, edited, stale, onRefresh, onChange }) {
  const textValue = (items || []).join('\n');

  const handleChange = (event) => {
    const lines = event.target.value.split('\n');
    onChange(lines);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="block text-[11px] font-semibold uppercase tracking-wide text-[#667085]">
          {label}
        </label>
        <div className="flex items-center gap-1.5">
          {stale && (
            <>
              <span className="rounded border border-amber-200 bg-[#FFF2D6] px-1.5 py-0.5 text-[10px] font-medium text-amber-900">
                Outdated
              </span>
              {onRefresh && (
                <button
                  type="button"
                  onClick={onRefresh}
                  className="inline-flex items-center gap-1 rounded border border-amber-300 bg-white px-1.5 py-0.5 text-[10px] font-medium text-amber-900 hover:bg-amber-50"
                >
                  <RefreshCw className="h-2.5 w-2.5" aria-hidden="true" />
                  Refresh
                </button>
              )}
            </>
          )}
          {edited && (
            <span className="rounded border border-[#E5E7EB] bg-[#F7F8FC] px-1.5 py-0.5 text-[10px] font-medium text-[#667085]">
              Edited
            </span>
          )}
        </div>
      </div>
      <AutoResizeTextarea
        id={id}
        minRows={Math.max(2, (items || []).length)}
        value={textValue}
        onChange={handleChange}
        className={`w-full rounded-md border px-3 py-2 text-xs leading-relaxed text-[#202939] focus:border-[#7776D8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7776D8]/20 ${
          stale ? 'border-amber-300 bg-[#FFF2D6]/30' : 'border-[#E5E7EB] bg-[#F7F8FC]/50'
        }`}
      />
      <p className="text-[10px] text-[#98A2B3]">One entry per line. Unresolved entries remain &ldquo;To be confirmed.&rdquo;</p>
    </div>
  );
}

function TextFieldEditor({ id, label, value, edited, onChange, rows = 2 }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-[11px] font-semibold uppercase tracking-wide text-[#667085]">
          {label}
        </label>
        {edited && (
          <span className="rounded border border-[#E5E7EB] bg-[#F7F8FC] px-1.5 py-0.5 text-[10px] font-medium text-[#667085]">
            Edited
          </span>
        )}
      </div>
      <AutoResizeTextarea
        id={id}
        minRows={rows}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-[#E5E7EB] bg-[#F7F8FC]/50 px-3 py-2 text-xs leading-relaxed text-[#202939] focus:border-[#7776D8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7776D8]/20"
      />
    </div>
  );
}

export default function EditableBriefSection({
  brief,
  resolvedProjectType,
  editedFields = {},
  staleFields = {},
  onUpdateBrief,
  onSyncField,
  onSyncAllStale,
}) {
  const updateField = (field, value) => {
    onUpdateBrief(field, { ...brief, [field]: value });
  };

  const staleKeys = Object.keys(staleFields).filter((k) => staleFields[k]);

  return (
    <section
      id="brief-section"
      aria-labelledby="brief-heading"
      className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-2xs"
    >
      <div className="flex flex-col gap-2 border-b border-[#E5E7EB] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-center gap-2">
          <FileEdit className="h-4 w-4 text-[#7776D8]" aria-hidden="true" />
          <div>
            <h3 id="brief-heading" className="text-sm font-semibold text-[#202939]">
              Editable Project Brief
            </h3>
            <p className="text-xs text-[#667085]">
              Structured 15-section working document synchronised with requirements, questions, and deliverables.
            </p>
          </div>
        </div>
        {resolvedProjectType && (
          <span className="self-start rounded-md border border-[#E5E7EB] bg-[#F7F8FC] px-2 py-0.5 text-[11px] font-medium text-[#667085] sm:self-center">
            {resolvedProjectType}
          </span>
        )}
      </div>

      {staleKeys.length > 0 && (
        <div
          role="status"
          className="flex flex-col gap-2 border-b border-amber-200 bg-[#FFF2D6]/70 px-4 py-2.5 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between sm:px-5"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              {staleKeys.length} manually edited brief section{staleKeys.length > 1 ? 's are' : ' is'} outdated after
              requirement, question, or deliverable edits. Refresh outdated sections or review manually.
            </span>
          </div>
          {onSyncAllStale && (
            <button
              type="button"
              onClick={onSyncAllStale}
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-amber-900 transition hover:bg-amber-50 sm:self-center"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              Refresh outdated sections
            </button>
          )}
        </div>
      )}

      <div className="divide-y divide-[#E5E7EB]">
        <div className="space-y-4 p-4 sm:p-5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#98A2B3]">
            Section Group A &bull; Context &amp; Target Users
          </p>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="lg:col-span-2">
              <TextFieldEditor
                id="brief-overview"
                label="1. Project Overview"
                value={brief.projectOverview}
                edited={editedFields.projectOverview}
                onChange={(val) => updateField('projectOverview', val)}
                rows={2}
              />
            </div>
            <TextFieldEditor
              id="brief-objective"
              label="2. Project Objective"
              value={brief.projectObjective}
              edited={editedFields.projectObjective}
              onChange={(val) => updateField('projectObjective', val)}
            />
            <TextFieldEditor
              id="brief-target-users"
              label="3. Target Users"
              value={brief.targetUsers}
              edited={editedFields.targetUsers}
              onChange={(val) => updateField('targetUsers', val)}
            />
          </div>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#98A2B3]">
            Section Group B &bull; Requirements &amp; Information Gaps
          </p>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ListFieldEditor
              id="brief-confirmed-requirements"
              label="4. Confirmed Requirements (Verified)"
              items={brief.confirmedRequirements}
              edited={editedFields.confirmedRequirements}
              stale={staleFields.confirmedRequirements}
              onRefresh={() => onSyncField?.('confirmedRequirements')}
              onChange={(val) => updateField('confirmedRequirements', val)}
            />
            <ListFieldEditor
              id="brief-unclear-requirements"
              label="5. Unclear Requirements"
              items={brief.unclearRequirements}
              edited={editedFields.unclearRequirements}
              stale={staleFields.unclearRequirements}
              onRefresh={() => onSyncField?.('unclearRequirements')}
              onChange={(val) => updateField('unclearRequirements', val)}
            />
            <div className="lg:col-span-2">
              <ListFieldEditor
                id="brief-missing-info"
                label="6. Missing Information"
                items={brief.missingInformation}
                edited={editedFields.missingInformation}
                stale={staleFields.missingInformation}
                onRefresh={() => onSyncField?.('missingInformation')}
                onChange={(val) => updateField('missingInformation', val)}
              />
            </div>
            <div className="lg:col-span-2">
              <ListFieldEditor
                id="brief-functional"
                label="7. Functional Requirements (Draft)"
                items={brief.functionalRequirements}
                edited={editedFields.functionalRequirements}
                stale={staleFields.functionalRequirements}
                onRefresh={() => onSyncField?.('functionalRequirements')}
                onChange={(val) => updateField('functionalRequirements', val)}
              />
            </div>
          </div>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#98A2B3]">
            Section Group C &bull; Architecture, Constraints &amp; Deliverables
          </p>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ListFieldEditor
              id="brief-non-functional"
              label="8. Design & Non-Functional Requirements"
              items={brief.nonFunctionalRequirements}
              edited={editedFields.nonFunctionalRequirements}
              onChange={(val) => updateField('nonFunctionalRequirements', val)}
            />
            <ListFieldEditor
              id="brief-technical"
              label="9. Technical Constraints"
              items={brief.technicalConstraints}
              edited={editedFields.technicalConstraints}
              stale={staleFields.technicalConstraints}
              onRefresh={() => onSyncField?.('technicalConstraints')}
              onChange={(val) => updateField('technicalConstraints', val)}
            />
            <ListFieldEditor
              id="brief-deliverables"
              label="10. Deliverables"
              items={brief.deliverables}
              edited={editedFields.deliverables}
              stale={staleFields.deliverables}
              onRefresh={() => onSyncField?.('deliverables')}
              onChange={(val) => updateField('deliverables', val)}
            />
            <ListFieldEditor
              id="brief-dependencies"
              label="11. Dependencies & Content Responsibilities"
              items={brief.dependencies}
              edited={editedFields.dependencies}
              onChange={(val) => updateField('dependencies', val)}
            />
          </div>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#98A2B3]">
            Section Group D &bull; Questions, Acceptance &amp; Timeline
          </p>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="lg:col-span-2">
              <ListFieldEditor
                id="brief-questions"
                label="12. Clarification Questions"
                items={brief.clarificationQuestions}
                edited={editedFields.clarificationQuestions}
                stale={staleFields.clarificationQuestions}
                onRefresh={() => onSyncField?.('clarificationQuestions')}
                onChange={(val) => updateField('clarificationQuestions', val)}
              />
            </div>
            <ListFieldEditor
              id="brief-assumptions"
              label="13. Assumptions Requiring Confirmation"
              items={brief.assumptionsRequiringConfirmation}
              edited={editedFields.assumptionsRequiringConfirmation}
              onChange={(val) => updateField('assumptionsRequiringConfirmation', val)}
            />
            <TextFieldEditor
              id="brief-acceptance"
              label="14. Acceptance Criteria"
              value={brief.acceptanceCriteria}
              edited={editedFields.acceptanceCriteria}
              onChange={(val) => updateField('acceptanceCriteria', val)}
            />
            <div className="lg:col-span-2">
              <ListFieldEditor
                id="brief-open-decisions"
                label="15. Open Decisions"
                items={brief.openDecisions}
                edited={editedFields.openDecisions}
                stale={staleFields.openDecisions}
                onRefresh={() => onSyncField?.('openDecisions')}
                onChange={(val) => updateField('openDecisions', val)}
              />
            </div>
            <div className="lg:col-span-2">
              <TextFieldEditor
                id="brief-timeline"
                label="Timeline and Milestones"
                value={brief.timelineAndMilestones}
                edited={editedFields.timelineAndMilestones}
                onChange={(val) => updateField('timelineAndMilestones', val)}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
