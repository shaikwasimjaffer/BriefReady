import {
  AlertCircle,
  FileCheck2,
  FileEdit,
  HelpCircle,
  LayoutDashboard,
  ListChecks,
  ListFilter,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react';

export default function Sidebar({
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
      <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#5B5AC7] text-white shadow-2xs">
            <FileCheck2 className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold tracking-tight text-[#202939]">BriefReady</p>
            <p className="text-[11px] text-[#667085]">Requirement Workspace</p>
          </div>
        </div>
        {isMobileOpen && onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-md p-1 text-[#667085] hover:bg-[#F7F8FC] hover:text-[#202939] lg:hidden"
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
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#7776D8]/35 bg-[#F0F0FF] px-3 py-1.5 text-xs font-medium text-[#4F4EC0] transition hover:border-[#7776D8] hover:bg-[#E7E7FF] focus:outline-none focus:ring-2 focus:ring-[#7776D8]/40"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          New Analysis
        </button>
      </div>

      <nav aria-label="Workspace sections" className="flex-1 overflow-y-auto px-2.5 pb-4">
        <p className="px-2 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[#98A2B3]">
          Analysis Sections
        </p>
        <ul className="space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={!hasAnalysis}
                  onClick={() => {
                    onNavigate(item.id, item.targetId);
                    onCloseMobile?.();
                  }}
                  aria-current={isActive && hasAnalysis ? 'page' : undefined}
                  className={`group flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-[#7776D8]/40 ${
                    !hasAnalysis
                      ? 'cursor-not-allowed text-[#98A2B3]/70'
                      : isActive
                        ? 'bg-[#F0F0FF] text-[#4F4EC0]'
                        : 'text-[#667085] hover:bg-[#F7F8FC] hover:text-[#202939]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        !hasAnalysis
                          ? 'text-[#98A2B3]/60'
                          : isActive
                            ? 'text-[#5B5AC7]'
                            : 'text-[#98A2B3] group-hover:text-[#667085]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {hasAnalysis && item.count !== null && item.count !== undefined && (
                    <span
                      className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-medium tabular-nums ${
                        isActive ? 'bg-white text-[#4F4EC0]' : 'bg-[#F7F8FC] text-[#667085]'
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
      </nav>

      <div className="border-t border-[#E5E7EB] px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-[11px] text-[#667085]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>Stateless &bull; Evidence Gate</span>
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
