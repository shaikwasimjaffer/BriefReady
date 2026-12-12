import {
  ChevronRight,
  FileDown,
  History,
  LogIn,
  LogOut,
  Menu,
  PanelRight,
  RotateCcw,
  Save,
  Share2,
  Sparkles,
} from 'lucide-react';

export default function WorkspaceHeader({
  viewMode = 'workspace',
  analysis,
  activeProject,
  user,
  demoEnabled,
  onOpenMobileNav,
  onOpenInspector,
  onReset,
  onSaveProject,
  onOpenVersions,
  onOpenShareReview,
  onOpenExportIntegrations,
  onOpenAuth,
  onQuickDemo,
  onLogout,
}) {
  const titleText =
    viewMode === 'projects'
      ? 'Project Workspaces'
      : viewMode === 'reviews'
        ? 'Client Reviews Dashboard'
        : activeProject
          ? activeProject.title
          : analysis
            ? 'Requirement Review'
            : 'New Request Analysis';

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-xs">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#E5E7EB] bg-white text-[#475467] transition hover:bg-[#F7F8FC] hover:text-[#202939] lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex min-w-0 items-center gap-2 text-xs sm:text-sm">
            <span className="hidden font-medium text-[#596579] sm:inline">Workspace</span>
            <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-[#596579] sm:inline" aria-hidden="true" />
            <h1 className="truncate text-sm font-semibold tracking-tight text-[#202939] sm:text-base">
              {titleText}
            </h1>
            {activeProject && viewMode === 'workspace' && (
              <span className="rounded-md bg-[#202939] px-2 py-0.5 text-[11px] font-semibold text-white">
                v{activeProject.currentVersionNumber}
              </span>
            )}
            {viewMode === 'workspace' && analysis?.resolvedProjectType && (
              <span className="hidden rounded-md border border-[#7776D8]/30 bg-[#F0F0FF] px-2.5 py-0.5 text-xs font-medium text-[#4F4EC0] md:inline-flex">
                {analysis.resolvedProjectType}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {viewMode === 'workspace' && analysis && (
            <>
              {onSaveProject && (
                <button
                  type="button"
                  onClick={onSaveProject}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#5B5AC7] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#4F4EC0]"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{activeProject ? `Save v${activeProject.currentVersionNumber + 1}` : 'Save Project'}</span>
                </button>
              )}

              {activeProject && onOpenVersions && (
                <button
                  type="button"
                  onClick={onOpenVersions}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#202939] transition hover:bg-[#F7F8FC]"
                >
                  <History className="h-3.5 w-3.5 text-[#596579]" aria-hidden="true" />
                  <span className="hidden sm:inline">Versions</span>
                </button>
              )}

              {activeProject && onOpenShareReview && (
                <button
                  type="button"
                  onClick={onOpenShareReview}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#202939] transition hover:bg-[#F7F8FC]"
                >
                  <Share2 className="h-3.5 w-3.5 text-[#4F4EC0]" aria-hidden="true" />
                  <span className="hidden sm:inline">Share Review</span>
                </button>
              )}

              {onOpenExportIntegrations && (
                <button
                  type="button"
                  onClick={() => onOpenExportIntegrations('documents')}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#202939] transition hover:bg-[#F7F8FC]"
                >
                  <FileDown className="h-3.5 w-3.5 text-[#4F4EC0]" aria-hidden="true" />
                  <span className="hidden md:inline">Export / PM</span>
                </button>
              )}

              <button
                type="button"
                onClick={onReset}
                aria-label="Reset current analysis"
                className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#202939] transition hover:bg-[#F7F8FC]"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#596579]" aria-hidden="true" />
                <span className="hidden sm:inline">Reset</span>
              </button>

              <button
                type="button"
                onClick={onOpenInspector}
                aria-label="Toggle properties panel"
                className="inline-flex items-center gap-1 rounded-md border border-[#7776D8]/35 bg-[#F0F0FF] px-2.5 py-1.5 text-xs font-medium text-[#4F4EC0] transition hover:bg-[#E7E7FF] xl:hidden"
              >
                <PanelRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Inspector</span>
              </button>
            </>
          )}

          {user ? (
            <div className="ml-1 flex items-center gap-1.5 border-l border-[#E5E7EB] pl-2">
              <span className="hidden max-w-[140px] truncate text-xs font-medium text-[#202939] sm:inline">
                {user.name}
              </span>
              {user.demo && (
                <span className="rounded bg-[#F0F0FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#4F4EC0]">
                  Demo
                </span>
              )}
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Sign out"
                  className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2 py-1.5 text-xs font-medium text-[#475467] hover:bg-[#F7F8FC] hover:text-[#202939]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">Sign Out</span>
                </button>
              )}
            </div>
          ) : (
            onOpenAuth && (
              <div className="ml-1 flex items-center gap-1.5 border-l border-[#E5E7EB] pl-2">
                {demoEnabled && onQuickDemo && (
                  <button
                    type="button"
                    onClick={onQuickDemo}
                    className="inline-flex items-center gap-1 rounded-md border border-[#7776D8]/45 bg-[#F0F0FF] px-2.5 py-1.5 text-xs font-semibold text-[#4F4EC0] hover:bg-[#E7E7FF]"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Try Judge Demo</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#202939] hover:bg-[#F7F8FC]"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign In</span>
                </button>
              </div>
            )
          )}
        </div>
      </div>
    </header>
  );
}
