import { useState } from 'react';
import { PanelRightOpen, Plus, Trash2 } from 'lucide-react';
import AutoResizeTextarea from './AutoResizeTextarea';

export default function DeliverablesSection({
  deliverables,
  selectedIndex,
  onSelectDeliverable,
  onInspectDeliverable,
  onToggleDeliverable,
  onUpdateDeliverableTitle,
  onUpdateDeliverable,
  onUpdateDeliverableStatus,
  onAddDeliverable,
  onRemoveDeliverable,
}) {
  const [newDescription, setNewDescription] = useState('');

  const confirmedCount = deliverables.filter((d) => d.status === 'Confirmed').length;
  const proposedCount = deliverables.length - confirmedCount;

  const handleAdd = (event) => {
    event.preventDefault();
    const trimmed = newDescription.trim();
    if (!trimmed) {
      return;
    }
    onAddDeliverable(trimmed);
    setNewDescription('');
  };

  return (
    <section
      id="deliverables-section"
      aria-labelledby="deliverables-heading"
      className="scroll-mt-20 space-y-4 border-b border-[#E8E8E6] pb-8"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="deliverables-heading" className="text-base font-medium tracking-tight text-[#111111]">
            Expected deliverables
          </h2>
          <p className="mt-0.5 text-xs text-[#555555]">
            Primary verified project outputs and nested functional capabilities.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
          <span className="rounded border border-[#111111] bg-[#111111] px-2 py-0.5 text-[#FFFFFF]">
            Confirmed: {confirmedCount}
          </span>
          <span className="rounded border border-[#D2D2CF] bg-[#F4F4F2] px-2 py-0.5 text-[#111111]">
            Scope TBC: {proposedCount}
          </span>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-[#E8E8E6] bg-[#FFFFFF]">
        {deliverables.length === 0 ? (
          <p className="p-4 text-sm text-[#555555] sm:p-5">No deliverables added yet.</p>
        ) : (
          <div className="divide-y divide-[#E8E8E6]">
            {deliverables.map((item, idx) => {
              const isSelected = selectedIndex === idx;
              const displayTitle = item.title || item.description;
              const hasDistinctDescription = Boolean(item.description && item.title && item.description !== item.title);
              return (
                <div
                  key={item.id || idx}
                  onClick={() => onSelectDeliverable?.(idx)}
                  className={`cursor-pointer px-4 py-3.5 transition sm:px-5 ${
                    isSelected ? 'border-l-2 border-l-[#111111] bg-[#FAFAFA]' : 'hover:bg-[#FAFAFA]'
                  }`}
                >
                  <div className="flex flex-col gap-2.5 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <AutoResizeTextarea
                        minRows={1}
                        aria-label={`Deliverable title ${idx + 1}`}
                        value={displayTitle}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectDeliverable?.(idx);
                        }}
                        onFocus={() => onSelectDeliverable?.(idx)}
                        onChange={(e) => onUpdateDeliverableTitle(idx, e.target.value)}
                        className={`w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-sm font-medium transition hover:border-[#E8E8E6] focus:border-[#111111] focus:bg-[#FFFFFF] focus:outline-none ${
                          item.completed ? 'text-[#666666] line-through' : 'text-[#111111]'
                        }`}
                      />

                      {hasDistinctDescription && (
                        <AutoResizeTextarea
                          minRows={1}
                          aria-label={`Deliverable description ${idx + 1}`}
                          value={item.description}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => onUpdateDeliverable(idx, e.target.value)}
                          className="w-full rounded border border-[#E8E8E6] bg-[#FAFAFA] px-2.5 py-1.5 text-xs text-[#555555] focus:border-[#111111] focus:bg-[#FFFFFF] focus:outline-none"
                        />
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5 lg:pt-0.5">
                      <label
                        onClick={(e) => e.stopPropagation()}
                        title="Track delivery completion independently from scope confirmation"
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1 text-xs transition ${
                          item.completed
                            ? 'border-[#111111] bg-[#111111] font-medium text-[#FFFFFF]'
                            : 'border-[#E8E8E6] bg-[#FFFFFF] text-[#555555] hover:border-[#111111] hover:text-[#111111]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Mark deliverable ${item.description} complete`}
                          checked={Boolean(item.completed)}
                          onChange={() => onToggleDeliverable(idx)}
                          className="h-3.5 w-3.5 accent-[#111111]"
                        />
                        <span>{item.completed ? 'Completed' : 'Mark complete'}</span>
                      </label>

                      <select
                        aria-label={`Deliverable status ${idx + 1}`}
                        value={item.status || 'To be confirmed'}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => onUpdateDeliverableStatus(idx, e.target.value)}
                        className={`rounded border px-2 py-1 text-xs font-medium focus:outline-none ${
                          item.status === 'Confirmed'
                            ? 'border-[#111111] bg-[#FFFFFF] text-[#111111]'
                            : 'border-dashed border-[#666666] bg-[#FAFAFA] text-[#555555]'
                        }`}
                      >
                        <option value="Confirmed">Confirmed</option>
                        <option value="To be confirmed">To be confirmed</option>
                      </select>

                      {item.userEdited && (
                        <span className="rounded border border-[#D2D2CF] bg-[#FFFFFF] px-2 py-0.5 text-[11px] text-[#555555]">
                          Edited
                        </span>
                      )}

                      {item.needsSyncReview && (
                        <span className="rounded border border-dashed border-[#666666] bg-[#F4F4F2] px-2 py-0.5 text-[11px] text-[#111111]">
                          {item.sourceRequirementRemoved ? 'Source requirement removed' : 'Source changed — review'}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          (onInspectDeliverable || onSelectDeliverable)?.(idx);
                        }}
                        aria-label={`Inspect deliverable ${idx + 1}`}
                        className="inline-flex items-center gap-1 rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#555555] transition hover:border-[#111111] hover:text-[#111111]"
                      >
                        <PanelRightOpen className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>Inspect</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveDeliverable(idx);
                        }}
                        aria-label={`Remove deliverable ${item.description}`}
                        className="inline-flex items-center gap-1 rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#555555] transition hover:border-[#111111] hover:text-[#111111]"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>

                  {(item.sourceRequirementOrReason ||
                    item.relatedClarification ||
                    (item.includedFunctionalFeatures && item.includedFunctionalFeatures.length > 0)) && (
                    <div className="mt-2.5 space-y-2 text-xs text-[#555555]">
                      {item.sourceRequirementOrReason && (
                        <p>
                          <span className="font-medium text-[#111111]">Source:</span> {item.sourceRequirementOrReason}
                        </p>
                      )}
                      {item.includedFunctionalFeatures && item.includedFunctionalFeatures.length > 0 && (
                        <div className="rounded border border-[#E8E8E6] bg-[#FAFAFA] px-3 py-2">
                          <p className="text-xs font-medium text-[#111111]">
                            Confirmed Functional Capabilities Included:
                          </p>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-[#555555]">
                            {item.includedFunctionalFeatures.map((feat, fIdx) => (
                              <li key={`${item.id}-feat-${fIdx}`}>{feat}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {item.relatedClarification && (
                        <p>
                          <span className="font-medium text-[#111111]">Related clarification:</span>{' '}
                          {item.relatedClarification}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <form onSubmit={handleAdd} className="flex flex-col gap-2 border-t border-[#E8E8E6] bg-[#FAFAFA] px-4 py-3 sm:flex-row sm:px-5">
          <input
            type="text"
            aria-label="New deliverable description"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Add a deliverable item..."
            className="flex-1 rounded border border-[#E8E8E6] bg-[#FFFFFF] px-3 py-1.5 text-sm text-[#111111] placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded border border-[#D2D2CF] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] transition hover:border-[#111111] hover:bg-[#111111] hover:text-[#FFFFFF]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Add Deliverable
          </button>
        </form>
      </div>
    </section>
  );
}
