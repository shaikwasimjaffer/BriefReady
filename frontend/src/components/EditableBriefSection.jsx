import { AlertTriangle, FileEdit, RefreshCw } from 'lucide-react';

function ListFieldEditor({ id, label, items, edited, stale, onRefresh, onChange }) {
  const textValue = (items || []).join('\n');

  const handleChange = (event) => {
    const lines = event.target.value.split('\n');
    onChange(lines);
  };

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
          {label}
        </label>
        <div className="flex items-center gap-1.5">
          {stale && (
            <>
              <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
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
            <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
              Edited
            </span>
          )}
        </div>
      </div>
      <textarea
        id={id}
        rows={Math.max(3, Math.min(6, (items || []).length + 1))}
        value={textValue}
        onChange={handleChange}
        className={`w-full rounded-lg border px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 ${
          stale ? 'border-amber-300 bg-amber-50/30' : 'border-slate-300 bg-slate-50/40'
        }`}
      />
      <p className="mt-1 text-[11px] text-slate-500">One item per line. Unconfirmed entries should say &ldquo;To be confirmed.&rdquo;</p>
    </div>
  );
}

function TextFieldEditor({ id, label, value, edited, onChange, rows = 2 }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
          {label}
        </label>
        {edited && (
          <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
            Edited
          </span>
        )}
      </div>
      <textarea
        id={id}
        rows={rows}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-300 bg-slate-50/40 px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
      />
    </div>
  );
}

export default function EditableBriefSection({
  brief,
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
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <FileEdit className="h-4 w-4 text-slate-700" aria-hidden="true" />
          <div>
            <h3 id="brief-heading" className="text-base font-semibold text-slate-900">
              Editable Project Brief
            </h3>
            <p className="text-xs text-slate-600">
              Structured 15-section brief synchronised with current requirements, questions, and deliverables. Manual
              brief edits are preserved safely and flagged if upstream items change.
            </p>
          </div>
        </div>
      </div>

      {staleKeys.length > 0 && (
        <div
          role="status"
          className="mt-4 flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between"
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
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-amber-900 transition hover:bg-amber-100 sm:self-center"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              Refresh outdated sections
            </button>
          )}
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="lg:col-span-2">
          <TextFieldEditor
            id="brief-overview"
            label="1. Project Overview"
            value={brief.projectOverview}
            edited={editedFields.projectOverview}
            onChange={(val) => updateField('projectOverview', val)}
            rows={3}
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

        <ListFieldEditor
          id="brief-missing-info"
          label="6. Missing Information"
          items={brief.missingInformation}
          edited={editedFields.missingInformation}
          stale={staleFields.missingInformation}
          onRefresh={() => onSyncField?.('missingInformation')}
          onChange={(val) => updateField('missingInformation', val)}
        />

        <ListFieldEditor
          id="brief-functional"
          label="7. Functional Requirements (Draft)"
          items={brief.functionalRequirements}
          edited={editedFields.functionalRequirements}
          stale={staleFields.functionalRequirements}
          onRefresh={() => onSyncField?.('functionalRequirements')}
          onChange={(val) => updateField('functionalRequirements', val)}
        />

        <ListFieldEditor
          id="brief-non-functional"
          label="8. Non-Functional Requirements"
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
          label="11. Dependencies"
          items={brief.dependencies}
          edited={editedFields.dependencies}
          onChange={(val) => updateField('dependencies', val)}
        />

        <ListFieldEditor
          id="brief-questions"
          label="12. Clarification Questions"
          items={brief.clarificationQuestions}
          edited={editedFields.clarificationQuestions}
          stale={staleFields.clarificationQuestions}
          onRefresh={() => onSyncField?.('clarificationQuestions')}
          onChange={(val) => updateField('clarificationQuestions', val)}
        />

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

        <ListFieldEditor
          id="brief-open-decisions"
          label="15. Open Decisions"
          items={brief.openDecisions}
          edited={editedFields.openDecisions}
          stale={staleFields.openDecisions}
          onRefresh={() => onSyncField?.('openDecisions')}
          onChange={(val) => updateField('openDecisions', val)}
        />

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
    </section>
  );
}
