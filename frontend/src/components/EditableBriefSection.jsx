import { AlertTriangle, FileEdit, RefreshCw } from 'lucide-react';
import AutoResizeTextarea from './AutoResizeTextarea';

function ListFieldEditor({ id, label, items, edited, stale, onRefresh, onChange }) {
  const textValue = (items || []).join('\n');

  const handleChange = (event) => {
    const lines = event.target.value.split('\n');
    onChange(lines);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="block font-mono text-[11px] uppercase tracking-wider text-[#555555]">
          {label}
        </label>
        <div className="flex items-center gap-1.5">
          {stale && (
            <>
              <span className="rounded border border-dashed border-[#666666] bg-[#F4F4F2] px-2 py-0.5 font-mono text-[10px] font-medium text-[#111111]">
                Outdated
              </span>
              {onRefresh && (
                <button
                  type="button"
                  onClick={onRefresh}
                  className="inline-flex items-center gap-1 rounded border border-[#111111] bg-[#FFFFFF] px-2 py-0.5 text-[11px] font-medium text-[#111111] transition hover:bg-[#111111] hover:text-[#FFFFFF]"
                >
                  <RefreshCw className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                  Refresh
                </button>
              )}
            </>
          )}
          {edited && (
            <span className="rounded border border-[#D2D2CF] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[10px] text-[#555555]">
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
        className={`w-full rounded border px-3 py-2 text-sm leading-relaxed text-[#111111] focus:border-[#111111] focus:bg-[#FFFFFF] focus:outline-none ${
          stale ? 'border-dashed border-[#666666] bg-[#F4F4F2]/50' : 'border-[#E8E8E6] bg-[#FAFAFA]'
        }`}
      />
      <p className="text-[11px] text-[#666666]">One entry per line. Unresolved entries remain &ldquo;To be confirmed.&rdquo;</p>
    </div>
  );
}

function TextFieldEditor({ id, label, value, edited, onChange, rows = 2 }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block font-mono text-[11px] uppercase tracking-wider text-[#555555]">
          {label}
        </label>
        {edited && (
          <span className="rounded border border-[#D2D2CF] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[10px] text-[#555555]">
            Edited
          </span>
        )}
      </div>
      <AutoResizeTextarea
        id={id}
        minRows={rows}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded border border-[#E8E8E6] bg-[#FAFAFA] px-3 py-2 text-sm leading-relaxed text-[#111111] focus:border-[#111111] focus:bg-[#FFFFFF] focus:outline-none"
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
      className="scroll-mt-20 space-y-4"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-2.5">
          <FileEdit className="mt-1 h-4 w-4 shrink-0 text-[#111111]" strokeWidth={1.75} aria-hidden="true" />
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#666666]">
              PROJECT HANDOFF SPECIFICATION
            </p>
            <h2 id="brief-heading" className="text-lg font-medium tracking-tight text-[#111111]">
              Project brief
            </h2>
            <p className="text-xs text-[#555555]">
              Editorial 15-section working document synchronised with requirements, questions, and deliverables.
            </p>
          </div>
        </div>
        {resolvedProjectType && (
          <span className="self-start rounded border border-[#E8E8E6] bg-[#FAFAFA] px-2.5 py-0.5 font-mono text-[11px] text-[#555555] sm:self-center">
            {resolvedProjectType}
          </span>
        )}
      </div>

      {staleKeys.length > 0 && (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-lg border border-dashed border-[#666666] bg-[#F4F4F2] px-4 py-2.5 text-xs text-[#111111] sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" strokeWidth={1.75} aria-hidden="true" />
            <span>
              {staleKeys.length} manually edited brief section{staleKeys.length > 1 ? 's are' : ' is'} outdated after
              requirement, question, or deliverable edits. Refresh outdated sections or review manually.
            </span>
          </div>
          {onSyncAllStale && (
            <button
              type="button"
              onClick={onSyncAllStale}
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded border border-[#111111] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#111111] transition hover:bg-[#111111] hover:text-[#FFFFFF] sm:self-center"
            >
              <RefreshCw className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              Refresh outdated sections
            </button>
          )}
        </div>
      )}

      <div className="divide-y divide-[#E8E8E6] rounded-lg border border-[#E8E8E6] bg-[#FFFFFF]">
        <div className="space-y-4 p-5 sm:p-6">
          <p className="font-mono text-[11px] uppercase tracking-widest text-[#666666]">
            A &bull; Context &amp; Target Users
          </p>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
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

        <div className="space-y-4 p-5 sm:p-6">
          <p className="font-mono text-[11px] uppercase tracking-widest text-[#666666]">
            B &bull; Requirements &amp; Information Gaps
          </p>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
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

        <div className="space-y-4 p-5 sm:p-6">
          <p className="font-mono text-[11px] uppercase tracking-widest text-[#666666]">
            C &bull; Architecture, Constraints &amp; Deliverables
          </p>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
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

        <div className="space-y-4 p-5 sm:p-6">
          <p className="font-mono text-[11px] uppercase tracking-widest text-[#666666]">
            D &bull; Questions, Acceptance &amp; Timeline
          </p>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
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
              label="16. Timeline and Milestones"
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
