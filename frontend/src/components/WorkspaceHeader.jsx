import { useRef } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileDown,
  History,
  LogOut,
  Menu,
  MoreHorizontal,
  PanelRight,
  RotateCcw,
  Save,
  Share2,
} from 'lucide-react';

function closeDisclosure(event) {
  const disclosure = event.currentTarget.closest('details');
  if (disclosure) disclosure.open = false;
}

function handleDisclosureKeys(event) {
  if (event.key === 'Escape') {
    event.currentTarget.open = false;
    event.currentTarget.querySelector('summary')?.focus();
  }
}

function handleDisclosureBlur(event) {
  if (!event.currentTarget.contains(event.relatedTarget)) {
    event.currentTarget.open = false;
  }
}

function MenuAction({ icon: Icon, children, onClick, destructive = false }) {
  return (
    <button
      type="button"
      onClick={(event) => {
        onClick?.();
        closeDisclosure(event);
      }}
      className={`flex min-h-10 w-full items-center gap-2 rounded-md px-3 text-left text-sm transition ${
        destructive
          ? 'text-[#B23A38] hover:bg-[#FBECEB]'
          : 'text-[#303438] hover:bg-[#F1F3F3]'
      }`}
    >
      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      {children}
    </button>
  );
}

export default function WorkspaceHeader({
  viewMode = 'workspace',
  analysis,
  activeProject,
  reviewCount = 0,
  user,
  demoEnabled,
  onOpenMobileNav,
  onGoWorkspace,
  onOpenInspector,
  onReset,
  onSaveProject,
  isSavingProject = false,
  onOpenVersions,
  onOpenShareReview,
  onOpenExportIntegrations,
  onQuickDemo,
  onLogout,
}) {
  const titleText =
    viewMode === 'projects'
      ? 'Projects'
      : viewMode === 'reviews'
        ? 'Client Reviews'
        : activeProject
          ? activeProject.title
          : analysis
            ? 'Analysis Review'
            : 'New Request';

  const projectTypeLabels = {
    WEBSITE_WEB_APP: 'Website / Web Application',
    MOBILE_APP: 'Mobile Application',
    API_BACKEND_SERVICE: 'API / Backend Service',
  };
  const projectTypeLabel = projectTypeLabels[analysis?.resolvedProjectType] || analysis?.resolvedProjectType;
  const primaryAction = !analysis
    ? null
    : !activeProject
      ? 'save'
      : reviewCount === 0
        ? 'share'
        : 'export';

  const primaryButtonClass =
    'inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-[#17191B] px-2.5 text-xs font-medium text-white transition hover:bg-[#303438] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#326456] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:gap-2 sm:px-3.5 sm:text-sm';
  const secondaryButtonBase =
    'min-h-9 items-center justify-center gap-2 whitespace-nowrap rounded-md border border-[#CDD3D5] bg-white px-2.5 text-xs font-medium text-[#303438] transition hover:bg-[#F5F6F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#326456] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:px-3 sm:text-sm';
  const secondaryButtonClass = `inline-flex ${secondaryButtonBase}`;

  const actionMenu = useRef(null);
  const accountMenu = useRef(null);

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E6E7] bg-white">
      <div className="flex min-h-16 items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#E2E6E7] text-[#5F6870] transition hover:bg-[#F5F6F6] hover:text-[#17191B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#326456] lg:hidden"
          >
            <Menu className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>

          {onGoWorkspace && (
            <button
              type="button"
              onClick={onGoWorkspace}
              aria-label="Go to BriefReady workspace"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#17191B] text-white lg:hidden"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <rect x="1.5" y="1.5" width="4.5" height="4.5" stroke="currentColor" strokeWidth="1.4" />
                <line x1="8" y1="2.5" x2="12.5" y2="2.5" stroke="currentColor" strokeWidth="1.4" />
                <line x1="1.5" y1="8.5" x2="12.5" y2="8.5" stroke="currentColor" strokeWidth="1.4" />
                <line x1="1.5" y1="12" x2="8" y2="12" stroke="currentColor" strokeWidth="1.4" />
              </svg>
            </button>
          )}

          <div className="flex min-w-0 items-center gap-2 text-sm">
            <span className="hidden text-[#5F6870] lg:inline">Workspace</span>
            <ChevronRight className="hidden h-4 w-4 shrink-0 text-[#858D94] lg:inline" strokeWidth={1.75} aria-hidden="true" />
            <h1 className="truncate font-medium tracking-tight text-[#17191B]">{titleText}</h1>
            {activeProject && viewMode === 'workspace' && (
              <span className="shrink-0 rounded-md border border-[#E2E6E7] bg-[#F1F3F3] px-2 py-1 text-xs font-medium text-[#5F6870]">
                v{activeProject.currentVersionNumber}
              </span>
            )}
            {viewMode === 'workspace' && projectTypeLabel && (
              <span className="hidden truncate rounded-md bg-[#F5F6F6] px-2 py-1 text-xs text-[#5F6870] xl:inline-flex">
                {projectTypeLabel}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {viewMode === 'workspace' && analysis && (
            <>
              {primaryAction === 'save' && onSaveProject && (
                <button type="button" onClick={onSaveProject} disabled={isSavingProject} className={primaryButtonClass}>
                  <Save className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  {isSavingProject ? 'Saving…' : 'Save project'}
                </button>
              )}
              {primaryAction === 'share' && onOpenShareReview && (
                <button type="button" onClick={onOpenShareReview} aria-label="Share review" className={primaryButtonClass}>
                  <Share2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">Share review</span>
                  <span className="sm:hidden">Share</span>
                </button>
              )}
              {primaryAction === 'export' && onOpenExportIntegrations && (
                <button type="button" onClick={() => onOpenExportIntegrations('documents')} aria-label="Export brief" className={primaryButtonClass}>
                  <FileDown className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">Export brief</span>
                  <span className="sm:hidden">Export</span>
                </button>
              )}

              {activeProject && onSaveProject && (
                <button
                  type="button"
                  onClick={onSaveProject}
                  disabled={isSavingProject}
                  aria-label={isSavingProject ? 'Saving…' : `Save v${activeProject.currentVersionNumber + 1}`}
                  className={`hidden sm:inline-flex ${secondaryButtonBase}`}
                >
                  <Save className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  {isSavingProject ? 'Saving…' : `Save v${activeProject.currentVersionNumber + 1}`}
                </button>
              )}

              <details
                ref={actionMenu}
                className="relative"
                onKeyDown={handleDisclosureKeys}
                onBlur={handleDisclosureBlur}
              >
                <summary className={`${secondaryButtonClass} list-none cursor-pointer [&::-webkit-details-marker]:hidden`} aria-label="More project actions">
                  <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">More</span>
                  <ChevronDown className="hidden h-3.5 w-3.5 text-[#858D94] sm:inline" aria-hidden="true" />
                </summary>
                <div className="absolute right-0 top-full z-40 mt-2 w-56 rounded-lg border border-[#E2E6E7] bg-white p-1.5 shadow-lg" role="group" aria-label="Project actions">
                  {activeProject && onSaveProject && (
                    <div className="sm:hidden">
                      <MenuAction icon={Save} onClick={onSaveProject}>
                        {`Save new version (v${activeProject.currentVersionNumber + 1})`}
                      </MenuAction>
                    </div>
                  )}
                  {primaryAction !== 'share' && onOpenShareReview && activeProject && (
                    <MenuAction icon={Share2} onClick={onOpenShareReview}>Share review</MenuAction>
                  )}
                  {primaryAction !== 'export' && onOpenExportIntegrations && (
                    <MenuAction icon={FileDown} onClick={() => onOpenExportIntegrations('documents')}>Export and integrations</MenuAction>
                  )}
                  {activeProject && onOpenVersions && (
                    <MenuAction icon={History} onClick={onOpenVersions}>Version history</MenuAction>
                  )}
                  {onReset && (
                    <>
                      <div className="my-1 border-t border-[#E2E6E7]" />
                      <MenuAction icon={RotateCcw} onClick={onReset}>New request</MenuAction>
                    </>
                  )}
                </div>
              </details>

              {onOpenInspector && (
                <button
                  type="button"
                  onClick={onOpenInspector}
                  aria-label="Toggle properties panel"
                  className={`${secondaryButtonClass} px-2.5 xl:hidden`}
                >
                  <PanelRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden md:inline">Details</span>
                </button>
              )}
            </>
          )}

          {user ? (
            <details
              ref={accountMenu}
              className="relative border-l border-[#E2E6E7] pl-2"
              onKeyDown={handleDisclosureKeys}
              onBlur={handleDisclosureBlur}
            >
              <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-md px-2 text-sm text-[#303438] hover:bg-[#F5F6F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#326456] [&::-webkit-details-marker]:hidden">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F1F3F3] text-xs font-semibold text-[#303438]" aria-hidden="true">
                  {(user.name || 'U').trim().charAt(0).toUpperCase()}
                </span>
                <span className="hidden max-w-[140px] truncate font-medium sm:inline">{user.name}</span>
                {user.demo && <span className="hidden rounded bg-[#F1F3F3] px-1.5 py-0.5 text-[10px] font-medium text-[#5F6870] sm:inline">Demo</span>}
                <ChevronDown className="h-3.5 w-3.5 text-[#858D94]" aria-hidden="true" />
              </summary>
              <div className="absolute right-0 top-full z-40 mt-2 w-52 rounded-lg border border-[#E2E6E7] bg-white p-1.5 shadow-lg" role="group" aria-label="Account actions">
                <p className="truncate px-3 py-2 text-xs text-[#5F6870]">{user.name}</p>
                {onLogout && <MenuAction icon={LogOut} onClick={onLogout}>Sign out</MenuAction>}
              </div>
            </details>
          ) : (
            demoEnabled && onQuickDemo && (
              <button
                type="button"
                onClick={onQuickDemo}
                className="inline-flex min-h-9 items-center gap-2 rounded-md bg-[#17191B] px-3.5 text-sm font-medium text-white transition hover:bg-[#303438] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#326456] focus-visible:ring-offset-2"
              >
                Try Judge Demo
              </button>
            )
          )}
        </div>
      </div>
    </header>
  );
}
