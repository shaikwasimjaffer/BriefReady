import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  FolderOpen,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { formatUtcTimestamp } from '../utils/formatters';

export default function ProjectsDashboard({
  user,
  projects,
  isLoading,
  onOpenProject,
  onCreateNewAnalysis,
  onUpdateProjectMeta,
  onDeleteProject,
  onResetDemoWorkspace,
  onOpenReviewDashboard,
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editClient, setEditClient] = useState('');
  const [editStatus, setEditStatus] = useState('ACTIVE');
  const [savingMeta, setSavingMeta] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (projects || []).filter((p) => {
      if (statusFilter !== 'ALL' && (p.status || 'ACTIVE') !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (p.title || '').toLowerCase().includes(q) ||
        (p.clientName || '').toLowerCase().includes(q) ||
        (p.resolvedProjectType || '').toLowerCase().includes(q)
      );
    });
  }, [projects, search, statusFilter]);

  const startEdit = (project) => {
    setEditingId(project.id);
    setEditTitle(project.title || '');
    setEditClient(project.clientName || '');
    setEditStatus(project.status || 'ACTIVE');
  };

  const handleSaveEdit = async (e, project) => {
    e.preventDefault();
    if (!editTitle.trim()) return;
    setSavingMeta(true);
    try {
      await onUpdateProjectMeta(project.id, {
        title: editTitle.trim(),
        clientName: editClient.trim(),
        description: project.description || '',
        status: editStatus,
      });
      setEditingId(null);
    } finally {
      setSavingMeta(false);
    }
  };

  return (
    <section aria-label="Saved project workspaces" className="space-y-5">
      <div className="flex flex-col gap-3 rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-[#202939]">Project Workspaces</h2>
            {user?.demo && (
              <span className="rounded-full border border-[#7776D8]/40 bg-[#F0F0FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#4F4EC0]">
                Judge Demo Sandbox
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[#475467]">
            Manage multiple persistent requirement workspaces, version snapshots, and client approval progress.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenReviewDashboard}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-medium text-[#202939] transition hover:bg-[#F7F8FC]"
          >
            <Users className="h-3.5 w-3.5 text-[#4F4EC0]" aria-hidden="true" />
            Client Review Dashboard
          </button>

          {user?.demo && onResetDemoWorkspace && (
            <button
              type="button"
              onClick={onResetDemoWorkspace}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 transition hover:bg-amber-100"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Demo Workspace
            </button>
          )}

          <button
            type="button"
            onClick={onCreateNewAnalysis}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#5B5AC7] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#4F4EC0]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Requirement Analysis
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#596579]" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects by title, client, or category..."
            aria-label="Search saved projects"
            className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2 pl-9 pr-3 text-xs text-[#202939] outline-none focus:border-[#5B5AC7] focus:ring-2 focus:ring-[#7776D8]/20"
          />
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          {['ALL', 'ACTIVE', 'DRAFT', 'ARCHIVED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md border px-2.5 py-1.5 font-medium transition ${
                statusFilter === st
                  ? 'border-[#5B5AC7] bg-[#F0F0FF] text-[#4F4EC0]'
                  : 'border-[#E5E7EB] bg-white text-[#475467] hover:bg-[#F7F8FC]'
              }`}
            >
              {st === 'ALL' ? 'All' : st.charAt(0) + st.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-8 text-center text-sm text-[#475467]">
          Loading your saved project workspaces...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D0D5DD] bg-white p-8 text-center">
          <p className="text-sm font-semibold text-[#202939]">No matching saved projects yet</p>
          <p className="mt-1 text-xs text-[#475467]">
            Analyze a client message and click <strong>Save Project</strong> to create your first persistent brief version.
          </p>
          <button
            type="button"
            onClick={onCreateNewAnalysis}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#5B5AC7] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#4F4EC0]"
          >
            <Plus className="h-3.5 w-3.5" />
            Analyze a Client Request
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((project) => (
            <article
              key={project.id}
              className="flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-2xs transition hover:border-[#7776D8]/50"
            >
              {editingId === project.id ? (
                <form onSubmit={(e) => handleSaveEdit(e, project)} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#202939]">Title</label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-sm text-[#202939]"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#202939]">Client Name</label>
                      <input
                        type="text"
                        value={editClient}
                        onChange={(e) => setEditClient(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-xs text-[#202939]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#202939]">Status</label>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#202939]"
                      >
                        <option value="ACTIVE">Active</option>
                        <option value="DRAFT">Draft</option>
                        <option value="ARCHIVED">Archived</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-md border border-[#E5E7EB] px-3 py-1.5 text-xs text-[#475467]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingMeta}
                      className="rounded-md bg-[#5B5AC7] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      {savingMeta ? 'Saving...' : 'Save Info'}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md border border-[#7776D8]/35 bg-[#F0F0FF] px-2 py-0.5 text-[11px] font-semibold text-[#4F4EC0]">
                            v{project.currentVersionNumber}
                          </span>
                          <span className="rounded-md border border-[#E5E7EB] bg-[#F7F8FC] px-2 py-0.5 text-[11px] font-medium text-[#475467]">
                            {project.status || 'ACTIVE'}
                          </span>
                          {project.resolvedProjectType && (
                            <span className="rounded-md border border-[#E5E7EB] bg-white px-2 py-0.5 text-[11px] text-[#596579]">
                              {project.resolvedProjectType}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-2 truncate text-base font-semibold text-[#202939]">{project.title}</h3>
                        {project.clientName && (
                          <p className="text-xs font-medium text-[#475467]">Client: {project.clientName}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(project)}
                          aria-label={`Edit details for ${project.title}`}
                          className="rounded-md p-1.5 text-[#596579] transition hover:bg-[#F7F8FC] hover:text-[#202939]"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteProject(project)}
                          aria-label={`Delete project ${project.title}`}
                          className="rounded-md p-1.5 text-[#596579] transition hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {project.description && (
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#475467]">
                        {project.description}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                      <span className="rounded-md bg-emerald-50 px-2 py-1 font-medium text-emerald-900">
                        Confirmed: {project.confirmedCount}
                      </span>
                      <span className="rounded-md bg-amber-50 px-2 py-1 font-medium text-amber-900">
                        Unclear: {project.unclearCount}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-1 font-medium text-slate-800">
                        Missing: {project.missingCount}
                      </span>
                      {(project.openReviewCount > 0 || project.approvedCount > 0 || project.changesRequestedCount > 0) && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#7776D8]/30 bg-[#F5F6FF] px-2 py-1 font-medium text-[#4F4EC0]">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Approved {project.approvedCount} / Changes {project.changesRequestedCount}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#F0F1F5] pt-3">
                    <span className="flex items-center gap-1 text-[11px] text-[#596579]">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      Updated {formatUtcTimestamp(project.updatedAt)}
                    </span>

                    <button
                      type="button"
                      onClick={() => onOpenProject(project.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#202939] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#111827]"
                    >
                      <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      Open Workspace
                    </button>
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
