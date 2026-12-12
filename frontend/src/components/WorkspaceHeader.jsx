import { ChevronRight, Menu, PanelRight, RotateCcw } from 'lucide-react';

export default function WorkspaceHeader({
  analysis,
  onOpenMobileNav,
  onOpenInspector,
  onReset,
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-xs">
      <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#E5E7EB] bg-white text-[#475467] transition hover:bg-[#F7F8FC] hover:text-[#202939] lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex min-w-0 items-center gap-2 text-xs sm:text-sm">
            <span className="font-medium text-[#596579]">Workspace</span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#596579]" aria-hidden="true" />
            <h1 className="truncate text-base font-semibold tracking-tight text-[#202939] sm:text-lg">
              {analysis ? 'Requirement Review' : 'New Request Analysis'}
            </h1>
            {analysis?.resolvedProjectType && (
              <span className="hidden rounded-md border border-[#7776D8]/30 bg-[#F0F0FF] px-2.5 py-0.5 text-xs font-medium text-[#4F4EC0] sm:inline-flex">
                {analysis.resolvedProjectType}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {analysis && (
            <>
              <button
                type="button"
                onClick={onReset}
                aria-label="Reset current analysis"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#202939] transition hover:bg-[#F7F8FC]"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#596579]" aria-hidden="true" />
                <span className="hidden sm:inline">Reset</span>
              </button>
              <button
                type="button"
                onClick={onOpenInspector}
                aria-label="Toggle properties panel"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#7776D8]/35 bg-[#F0F0FF] px-3 py-1.5 text-xs font-medium text-[#4F4EC0] transition hover:bg-[#E7E7FF] xl:hidden"
              >
                <PanelRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Inspector</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
