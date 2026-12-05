import { useState } from 'react';
import { ListChecks, Plus, Trash2 } from 'lucide-react';

export default function DeliverablesSection({
  deliverables,
  onToggleDeliverable,
  onUpdateDeliverable,
  onUpdateDeliverableStatus,
  onAddDeliverable,
  onRemoveDeliverable,
}) {
  const [newDescription, setNewDescription] = useState('');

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
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        <ListChecks className="h-4 w-4 text-slate-700" aria-hidden="true" />
        <div>
          <h3 id="deliverables-heading" className="text-base font-semibold text-slate-900">
            Deliverables Checklist
          </h3>
          <p className="text-xs text-slate-600">
            Review deliverables, edit descriptions and confirmation statuses, mark items complete, or add items.
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-2.5">
        {deliverables.length === 0 ? (
          <p className="text-sm text-slate-600">No deliverables added yet.</p>
        ) : (
          deliverables.map((item, idx) => (
            <div
              key={item.id || idx}
              className="rounded-lg border border-slate-200 bg-slate-50/40 p-3.5"
            >
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="flex flex-1 items-center gap-3">
                  <input
                    type="checkbox"
                    aria-label={`Mark deliverable ${item.description} complete`}
                    checked={Boolean(item.completed)}
                    onChange={() => onToggleDeliverable(idx)}
                    className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                  <input
                    type="text"
                    aria-label={`Deliverable description ${idx + 1}`}
                    value={item.description}
                    onChange={(e) => onUpdateDeliverable(idx, e.target.value)}
                    className={`flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 ${
                      item.completed ? 'text-slate-400 line-through' : 'text-slate-900'
                    }`}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                  <select
                    aria-label={`Deliverable status ${idx + 1}`}
                    value={item.status || 'To be confirmed'}
                    onChange={(e) => onUpdateDeliverableStatus(idx, e.target.value)}
                    className={`rounded-md border px-2 py-0.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-slate-900 ${
                      item.status === 'Confirmed'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    <option value="Confirmed">Confirmed</option>
                    <option value="To be confirmed">To be confirmed</option>
                  </select>

                  {item.userEdited && (
                    <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      Edited
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => onRemoveDeliverable(idx)}
                    aria-label={`Remove deliverable ${item.description}`}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>

              {(item.sourceRequirementOrReason || item.relatedClarification) && (
                <div className="mt-2 space-y-0.5 pl-7 text-xs text-slate-600">
                  {item.sourceRequirementOrReason && (
                    <p>
                      <span className="font-medium text-slate-700">Source:</span> {item.sourceRequirementOrReason}
                    </p>
                  )}
                  {item.relatedClarification && (
                    <p>
                      <span className="font-medium text-slate-700">Related clarification:</span>{' '}
                      {item.relatedClarification}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleAdd} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          aria-label="New deliverable description"
          value={newDescription}
          onChange={(e) => setNewDescription(e.target.value)}
          placeholder="Add a deliverable item..."
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Deliverable
        </button>
      </form>
    </section>
  );
}
