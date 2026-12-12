import { useState } from 'react';
import { ListChecks, PanelRightOpen, Plus, Trash2 } from 'lucide-react';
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
      className="scroll-mt-20 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-2xs"
    >
      <div className="flex flex-col gap-2 border-b border-[#E5E7EB] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-center gap-2">
          <ListChecks className="h-4 w-4 text-[#4F4EC0]" aria-hidden="true" />
          <div>
            <h2 id="deliverables-heading" className="text-base font-semibold text-[#202939]">
              Deliverables Checklist
            </h2>
            <p className="text-xs text-[#475467]">
              Primary verified project outputs and nested functional capabilities. Edit inline or select a row to
              inspect provenance.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          <span className="rounded border border-emerald-200 bg-[#DFF4E8] px-2 py-0.5 font-medium text-emerald-900">
            Scope Confirmed: {confirmedCount}
          </span>
          <span className="rounded border border-amber-200 bg-[#FFF2D6] px-2 py-0.5 font-medium text-amber-900">
            Scope TBC: {proposedCount}
          </span>
        </div>
      </div>

      {deliverables.length === 0 ? (
        <p className="p-4 text-sm text-[#475467] sm:p-5">No deliverables added yet.</p>
      ) : (
        <div className="divide-y divide-[#E5E7EB]">
          {deliverables.map((item, idx) => {
            const isSelected = selectedIndex === idx;
            const displayTitle = item.title || item.description;
            const hasDistinctDescription = Boolean(item.description && item.title && item.description !== item.title);
            return (
              <div
                key={item.id || idx}
                onClick={() => onSelectDeliverable?.(idx)}
                className={`cursor-pointer px-4 py-3.5 transition sm:px-5 ${
                  isSelected ? 'border-l-2 border-l-[#7776D8] bg-[#F0F0FF]/55' : 'hover:bg-[#F7F8FC]/80'
                }`}
              >
                <div className="flex flex-col gap-2.5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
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
                        className={`w-full rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-sm font-semibold focus:border-[#4F4EC0] focus:outline-none focus:ring-2 focus:ring-[#4F4EC0]/20 ${
                          item.completed ? 'text-[#596579] line-through' : 'text-[#202939]'
                        }`}
                      />
                    </div>

                    {hasDistinctDescription && (
                      <AutoResizeTextarea
                        minRows={1}
                        aria-label={`Deliverable description ${idx + 1}`}
                        value={item.description}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => onUpdateDeliverable(idx, e.target.value)}
                        className="w-full rounded-md border border-[#E5E7EB] bg-[#F7F8FC]/60 px-2.5 py-1.5 text-xs text-[#475467] focus:border-[#4F4EC0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F4EC0]/20"
                      />
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 lg:pt-0.5">
                    <label
                      onClick={(e) => e.stopPropagation()}
                      title="Track delivery completion independently from scope confirmation"
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                        item.completed
                          ? 'border-emerald-200 bg-[#DFF4E8]/70 text-emerald-900'
                          : 'border-[#E5E7EB] bg-[#F7F8FC] text-[#475467] hover:bg-white'
                      }`}
                    >
                      <input
                        type="checkbox"
                        aria-label={`Mark deliverable ${item.description} complete`}
                        checked={Boolean(item.completed)}
                        onChange={() => onToggleDeliverable(idx)}
                        className="h-3.5 w-3.5 rounded border-[#E5E7EB] text-[#4F4EC0] focus:ring-[#4F4EC0]"
                      />
                      <span>{item.completed ? 'Completed' : 'Mark complete'}</span>
                    </label>

                    <select
                      aria-label={`Deliverable status ${idx + 1}`}
                      value={item.status || 'To be confirmed'}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => onUpdateDeliverableStatus(idx, e.target.value)}
                      className={`rounded-md border px-2 py-1 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#4F4EC0]/30 ${
                        item.status === 'Confirmed'
                          ? 'border-emerald-200 bg-[#DFF4E8] text-emerald-900'
                          : 'border-amber-200 bg-[#FFF2D6] text-amber-900'
                      }`}
                    >
                      <option value="Confirmed">Confirmed</option>
                      <option value="To be confirmed">To be confirmed</option>
                    </select>

                    {item.userEdited && (
                      <span className="rounded border border-[#E5E7EB] bg-white px-2 py-0.5 text-xs font-medium text-[#475467]">
                        Edited
                      </span>
                    )}

                    {item.needsSyncReview && (
                      <span className="rounded border border-amber-200 bg-[#FFF2D6] px-2 py-0.5 text-xs font-medium text-amber-900">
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
                      className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#475467] transition hover:border-[#4F4EC0]/40 hover:text-[#4F4EC0]"
                    >
                      <PanelRightOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Inspect</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveDeliverable(idx);
                      }}
                      aria-label={`Remove deliverable ${item.description}`}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#475467] transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>

                {(item.sourceRequirementOrReason ||
                  item.relatedClarification ||
                  (item.includedFunctionalFeatures && item.includedFunctionalFeatures.length > 0)) && (
                  <div className="mt-2.5 space-y-2 text-xs text-[#475467]">
                    {item.sourceRequirementOrReason && (
                      <p>
                        <span className="font-medium text-[#202939]">Source:</span> {item.sourceRequirementOrReason}
                      </p>
                    )}
                    {item.includedFunctionalFeatures && item.includedFunctionalFeatures.length > 0 && (
                      <div className="rounded-md border border-[#E5E7EB] bg-[#F7F8FC] px-3 py-2">
                        <p className="text-xs font-semibold text-[#202939]">
                          Confirmed Functional Capabilities Included:
                        </p>
                        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-[#202939]">
                          {item.includedFunctionalFeatures.map((feat, fIdx) => (
                            <li key={`${item.id}-feat-${fIdx}`}>{feat}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {item.relatedClarification && (
                      <p>
                        <span className="font-medium text-[#202939]">Related clarification:</span>{' '}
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

      <form onSubmit={handleAdd} className="flex flex-col gap-2 border-t border-[#E5E7EB] bg-[#F7F8FC]/60 px-4 py-3 sm:flex-row sm:px-5">
        <input
          type="text"
          aria-label="New deliverable description"
          value={newDescription}
          onChange={(e) => setNewDescription(e.target.value)}
          placeholder="Add a deliverable item..."
          className="flex-1 rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-sm text-[#202939] placeholder:text-[#596579] focus:border-[#4F4EC0] focus:outline-none focus:ring-2 focus:ring-[#4F4EC0]/20"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#202939] transition hover:bg-[#F7F8FC] focus:outline-none focus:ring-2 focus:ring-[#4F4EC0]/40"
        >
          <Plus className="h-3.5 w-3.5 text-[#4F4EC0]" aria-hidden="true" />
          Add Deliverable
        </button>
      </form>
    </section>
  );
}
