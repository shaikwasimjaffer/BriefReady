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
  const [editError, setEditError] = useState('');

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
    setEditError('');
  };

  const handleSaveEdit = async (e, project) => {
    e.preventDefault();
    if (savingMeta) return;
    if (!editTitle.trim()) {
      setEditError('Enter a project title before saving.');
      return;
    }
    setEditError('');
    setSavingMeta(true);
    try {
      await onUpdateProjectMeta(project.id, {
        title: editTitle.trim(),
        clientName: editClient.trim(),
        description: project.description || '',
        status: editStatus,
      });
      setEditingId(null);
    } catch (err) {
      setEditError(err?.message || 'Could not update project details.');
    } finally {
      setSavingMeta(false);
    }
  };

  return (
    <section aria-label="Saved project workspaces" className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#E8E8E6] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-medium tracking-tight text-[#111111]">Projects</h2>
            {user?.demo && (
              <span className="rounded border border-[#D2D2CF] bg-[#F4F4F2] px-2 py-0.5 font-mono text-[10px] font-medium text-[#111111]">
                DEMO SANDBOX
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-[#555555]">
            Your saved project briefs and versions in this browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenReviewDashboard}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E8E8E6] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] transition hover:border-[#D2D2CF] hover:bg-[#FAFAFA]"
          >
            <Users className="h-3.5 w-3.5 text-[#555555]" strokeWidth={1.75} aria-hidden="true" />
            Client Review Dashboard
          </button>

          {user?.demo && onResetDemoWorkspace && (
            <button
              type="button"
              onClick={onResetDemoWorkspace}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D2D2CF] bg-[#FAFAFA] px-3 py-1.5 text-xs font-medium text-[#111111] transition hover:border-[#111111]"
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Reset Demo Workspace
            </button>
          )}

          <button
            type="button"
            onClick={onCreateNewAnalysis}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#111111] px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF] transition hover:bg-[#292929]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            New project
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#666666]" strokeWidth={1.75} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter projects..."
            aria-label="Search saved projects"
            className="w-full rounded-md border border-[#E8E8E6] bg-[#FFFFFF] py-1.5 pl-8.5 pr-3 text-xs text-[#111111] placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 text-xs">
          {['ALL', 'ACTIVE', 'DRAFT', 'ARCHIVED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded border px-2.5 py-1 text-xs transition ${
                statusFilter === st
                  ? 'border-[#111111] bg-[#111111] font-medium text-[#FFFFFF]'
                  : 'border-[#E8E8E6] bg-[#FFFFFF] text-[#555555] hover:border-[#D2D2CF] hover:text-[#111111]'
              }`}
            >
              {st === 'ALL' ? 'All' : st.charAt(0) + st.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-lg border border-[#E8E8E6] bg-[#FAFAFA] p-8 text-center text-xs text-[#555555]">
          Loading your saved project workspaces...
        </div>
      ) : (projects || []).length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#D2D2CF] bg-[#FAFAFA] p-10 text-center">
          <p className="text-sm font-medium text-[#111111]">No projects yet. Analyze your first client request to create a project.</p>
          <button
            type="button"
            onClick={onCreateNewAnalysis}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#111111] px-3.5 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#292929]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
            New project
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#D2D2CF] bg-[#FAFAFA] p-10 text-center">
          <p className="text-sm font-medium text-[#111111]">No projects match your current search or filter.</p>
          <p className="mt-1 text-xs text-[#555555]">Clear the search box or switch the status filter to view all {projects.length} saved projects.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatusFilter('ALL');
            }}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-[#111111] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#111111] hover:bg-[#111111] hover:text-[#FFFFFF]"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#E8E8E6] overflow-hidden rounded-lg border border-[#E8E8E6] bg-[#FFFFFF]">
          {filtered.map((project) => (
            <article
              key={project.id}
              className="px-4 py-4 transition hover:bg-[#FAFAFA] sm:px-5"
            >
              {editingId === project.id ? (
                <form onSubmit={(e) => handleSaveEdit(e, project)} className="space-y-3">
                  {editError && (
                    <p role="alert" className="rounded border border-dashed border-[#666666] bg-[#FAFAFA] px-3 py-2 text-xs text-[#111111]">
                      {editError}
                    </p>
                  )}
                  <div>
                    <label className="block text-[11px] font-medium text-[#505050]">Title</label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => {
                        setEditTitle(e.target.value);
                        if (editError) setEditError('');
                      }}
                      className="mt-1 w-full rounded border border-[#D2D2CF] px-2.5 py-1.5 text-sm text-[#111111] focus:border-[#111111]"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-medium text-[#555555]">Client Name</label>
                      <input
                        type="text"
                        value={editClient}
                        onChange={(e) => setEditClient(e.target.value)}
                        className="mt-1 w-full rounded border border-[#D2D2CF] px-2.5 py-1.5 text-xs text-[#111111] focus:border-[#111111]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#555555]">Status</label>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value)}
                        className="mt-1 w-full rounded border border-[#D2D2CF] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#111111] focus:border-[#111111]"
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
                      className="rounded border border-[#E8E8E6] px-3 py-1.5 text-xs text-[#555555] hover:text-[#111111]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingMeta}
                      className="rounded bg-[#111111] px-3 py-1.5 text-xs font-medium text-[#FFFFFF]"
                    >
                      {savingMeta ? 'Saving...' : 'Save Info'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-medium text-[#111111]">{project.title}</h3>
                      <span className="rounded border border-[#111111] bg-[#111111] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#FFFFFF]">
                        v{project.currentVersionNumber}
                      </span>
                      <span className="rounded border border-[#E8E8E6] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[10px] text-[#555555]">
                        {project.status || 'ACTIVE'}
                      </span>
                      {project.resolvedProjectType && (
                        <span className="rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2 py-0.5 text-[11px] text-[#555555]">
                          {project.resolvedProjectType}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#505050]">
                      {project.clientName && <span className="font-medium text-[#111111]">Client: {project.clientName}</span>}
                      <span className="font-mono text-[11px] tabular-nums">
                        Confirmed {project.confirmedCount} &bull; Unclear {project.unclearCount} &bull; Missing {project.missingCount}
                      </span>
                      {(project.openReviewCount > 0 || project.approvedCount > 0 || project.changesRequestedCount > 0) && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-[#111111]">
                          <CheckCircle2 className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          Approved {project.approvedCount} / Changes {project.changesRequestedCount}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-[#666666]">
                        <Clock className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        {formatUtcTimestamp(project.updatedAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEdit(project)}
                      aria-label={`Edit details for ${project.title}`}
                      className="inline-flex items-center gap-1 rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#555555] transition hover:border-[#111111] hover:text-[#111111]"
                    >
                      <Edit3 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Rename</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProject(project)}
                      aria-label={`Delete project ${project.title}`}
                      className="inline-flex items-center gap-1 rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#555555] transition hover:border-[#111111] hover:text-[#111111]"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenProject(project.id)}
                      className="inline-flex items-center gap-1.5 rounded bg-[#111111] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] transition hover:bg-[#292929]"
                    >
                      <FolderOpen className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      Open Workspace
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
