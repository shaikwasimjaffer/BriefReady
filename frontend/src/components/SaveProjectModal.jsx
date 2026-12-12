import { useState } from 'react';
import { Loader2, Save, X } from 'lucide-react';

export default function SaveProjectModal({
  open,
  onClose,
  isExistingProject,
  defaultTitle,
  defaultProjectType,
  onSubmit,
}) {
  const [title, setTitle] = useState(defaultTitle || 'New BriefReady Project');
  const [clientName, setClientName] = useState('');
  const [description, setDescription] = useState('');
  const [changeSummary, setChangeSummary] = useState(
    isExistingProject ? 'Updated workspace edits and brief' : 'Initial AI extraction & verification'
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open) {
    return null;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!isExistingProject && !title.trim()) {
      setError('Project title is required.');
      return;
    }
    setBusy(true);
    try {
      await onSubmit({
        title: title.trim(),
        clientName: clientName.trim(),
        description: description.trim(),
        projectType: defaultProjectType || 'AUTO_DETECT',
        changeSummary: changeSummary.trim(),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save project.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#202939]/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-project-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
          <div className="flex items-center gap-2">
            <Save className="h-4 w-4 text-[#4F4EC0]" />
            <h2 id="save-project-title" className="text-base font-semibold text-[#202939]">
              {isExistingProject ? 'Save New Immutable Version' : 'Save Workspace as Project'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close save dialog"
            className="rounded-lg p-1.5 text-[#596579] hover:bg-[#F7F8FC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 p-5">
          {!isExistingProject && (
            <>
              <div>
                <label htmlFor="save-project-name" className="block text-xs font-medium text-[#202939]">
                  Project Title
                </label>
                <input
                  id="save-project-name"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-[#202939]"
                />
              </div>
              <div>
                <label htmlFor="save-client-name" className="block text-xs font-medium text-[#202939]">
                  Client / Organization Name <span className="text-[#596579]">(optional)</span>
                </label>
                <input
                  id="save-client-name"
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g., SmileCare Dental Studio"
                  className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-xs text-[#202939]"
                />
              </div>
              <div>
                <label htmlFor="save-project-desc" className="block text-xs font-medium text-[#202939]">
                  Project Summary Note <span className="text-[#596579]">(optional)</span>
                </label>
                <textarea
                  id="save-project-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-xs text-[#202939]"
                />
              </div>
            </>
          )}

          <div>
            <label htmlFor="save-change-summary" className="block text-xs font-medium text-[#202939]">
              Version Change Summary
            </label>
            <input
              id="save-change-summary"
              type="text"
              value={changeSummary}
              onChange={(e) => setChangeSummary(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-xs text-[#202939]"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-[#475467]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#5B5AC7] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#4F4EC0]"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {isExistingProject ? 'Save New Version' : 'Save Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
