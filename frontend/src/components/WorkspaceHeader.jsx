import { ChevronRight, Menu, PanelRight, RotateCcw } from 'lucide-react';

export default function WorkspaceHeader({
  analysis,
  onOpenMobileNav,
  onOpenInspector,
  onReset,
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-xs">
      <div className="flex h-13 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E5E7EB] bg-white text-[#667085] transition hover:bg-[#F7F8FC] hover:text-[#202939] lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex min-w-0 items-center gap-1.5 text-xs">
            <span className="font-medium text-[#667085]">Workspace</span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#98A2B3]" aria-hidden="true" />
            <h1 className="truncate font-semibold text-[#202939]">
              {analysis ? 'Requirement Review' : 'New Request Analysis'}
            </h1>
            {analysis?.resolvedProjectType && (
              <span className="hidden rounded-md border border-[#E5E7EB] bg-[#F7F8FC] px-2 py-0.5 text-[11px] font-medium text-[#4F7CCF] sm:inline-flex">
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
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#202939] transition hover:bg-[#F7F8FC] focus:outline-none focus:ring-2 focus:ring-[#7776D8]/40"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#667085]" aria-hidden="true" />
                <span className="hidden sm:inline">Reset</span>
              </button>
              <button
                type="button"
                onClick={onOpenInspector}
                aria-label="Toggle properties panel"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#7776D8]/35 bg-[#F0F0FF] px-2.5 py-1 text-xs font-medium text-[#4F4EC0] transition hover:bg-[#E7E7FF] xl:hidden"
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
