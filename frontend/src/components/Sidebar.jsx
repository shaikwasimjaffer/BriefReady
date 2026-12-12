import {
  AlertCircle,
  FileCheck2,
  FileEdit,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  ListChecks,
  ListFilter,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

export default function Sidebar({
  viewMode = 'workspace',
  onSelectView,
  hasAnalysis,
  activeSection,
  counts,
  missingCount,
  questionsCount,
  deliverablesCount,
  onNavigate,
  onNewAnalysis,
  isMobileOpen,
  onCloseMobile,
  projectCount = 0,
}) {
  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard, targetId: 'overview-section', count: null },
    {
      id: 'requirements',
      label: 'Requirements',
      icon: ListFilter,
      targetId: 'requirements-section',
      count: counts ? counts.confirmed + counts.unclear + counts.missing : null,
    },
    {
      id: 'missing',
      label: 'Missing Information',
      icon: AlertCircle,
      targetId: 'missing-section',
      count: missingCount,
    },
    {
      id: 'questions',
      label: 'Clarification Questions',
      icon: HelpCircle,
      targetId: 'questions-section',
      count: questionsCount,
    },
    {
      id: 'deliverables',
      label: 'Deliverables',
      icon: ListChecks,
      targetId: 'deliverables-section',
      count: deliverablesCount,
    },
    {
      id: 'brief',
      label: 'Project Brief',
      icon: FileEdit,
      targetId: 'brief-section',
      count: null,
    },
  ];

  const content = (
    <div className="flex h-full flex-col bg-white text-[#202939]">
      <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#5B5AC7] text-white shadow-2xs">
            <FileCheck2 className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold tracking-tight text-[#202939]">BriefReady</p>
            <p className="text-xs text-[#596579]">Requirement Workspace</p>
          </div>
        </div>
        {isMobileOpen && onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-md p-1.5 text-[#475467] hover:bg-[#F7F8FC] hover:text-[#202939] lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="p-3">
        <button
          type="button"
          onClick={() => {
            onNewAnalysis();
            onCloseMobile?.();
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#7776D8]/45 bg-[#F0F0FF] px-3 py-2 text-xs font-semibold text-[#4F4EC0] transition hover:border-[#4F4EC0] hover:bg-[#E7E7FF]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          New Analysis
        </button>
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 space-y-4 overflow-y-auto px-2.5 pb-4">
        {onSelectView && (
          <div>
            <p className="px-2 pb-1.5 pt-1 text-xs font-semibold uppercase tracking-wider text-[#596579]">
              Platform
            </p>
            <ul className="space-y-1">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onSelectView('workspace');
                    onCloseMobile?.();
                  }}
                  className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium transition ${
                    viewMode === 'workspace'
                      ? 'bg-[#F0F0FF] font-semibold text-[#4F4EC0]'
                      : 'text-[#475467] hover:bg-[#F7F8FC] hover:text-[#202939]'
                  }`}
                >
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Workspace</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onSelectView('projects');
                    onCloseMobile?.();
                  }}
                  className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs font-medium transition ${
                    viewMode === 'projects'
                      ? 'bg-[#F0F0FF] font-semibold text-[#4F4EC0]'
                      : 'text-[#475467] hover:bg-[#F7F8FC] hover:text-[#202939]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <FolderKanban className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>My Projects</span>
                  </span>
                  {projectCount > 0 && (
                    <span className="rounded bg-[#F7F8FC] px-1.5 py-0.5 text-xs font-medium text-[#475467]">
                      {projectCount}
                    </span>
                  )}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onSelectView('reviews');
                    onCloseMobile?.();
                  }}
                  className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium transition ${
                    viewMode === 'reviews'
                      ? 'bg-[#F0F0FF] font-semibold text-[#4F4EC0]'
                      : 'text-[#475467] hover:bg-[#F7F8FC] hover:text-[#202939]'
                  }`}
                >
                  <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Client Reviews</span>
                </button>
              </li>
            </ul>
          </div>
        )}

        <div>
          <p className="px-2 pb-1.5 pt-1 text-xs font-semibold uppercase tracking-wider text-[#596579]">
            Analysis Sections
          </p>
          <ul className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = viewMode === 'workspace' && activeSection === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    disabled={!hasAnalysis}
                    onClick={() => {
                      onSelectView?.('workspace');
                      onNavigate(item.id, item.targetId);
                      onCloseMobile?.();
                    }}
                    aria-current={isActive && hasAnalysis ? 'page' : undefined}
                    className={`group flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs font-medium transition ${
                      !hasAnalysis
                        ? 'cursor-not-allowed text-[#596579]/75'
                        : isActive
                          ? 'bg-[#F0F0FF] font-semibold text-[#4F4EC0]'
                          : 'text-[#475467] hover:bg-[#F7F8FC] hover:text-[#202939]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          !hasAnalysis
                            ? 'text-[#596579]/75'
                            : isActive
                              ? 'text-[#4F4EC0]'
                              : 'text-[#596579] group-hover:text-[#202939]'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {hasAnalysis && item.count !== null && item.count !== undefined && (
                      <span
                        className={`ml-2 rounded px-1.5 py-0.5 text-xs font-medium tabular-nums ${
                          isActive ? 'bg-white text-[#4F4EC0]' : 'bg-[#F7F8FC] text-[#475467]'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      <div className="border-t border-[#E5E7EB] px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs text-[#596579]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>PostgreSQL &bull; Evidence Gate</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:sticky lg:top-0 lg:block lg:h-screen lg:w-56 lg:shrink-0 lg:border-r lg:border-[#E5E7EB]">
        {!isMobileOpen && content}
      </aside>

      {isMobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="fixed inset-0 bg-[#202939]/30 backdrop-blur-[1px]" onClick={onCloseMobile} />
          <div className="relative z-10 h-full w-64 max-w-[80vw] border-r border-[#E5E7EB] bg-white shadow-xl">
            {content}
          </div>
        </div>
      )}
    </>
  );
}
