import { useEffect, useState } from 'react';
import {
  FolderKanban,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

export default function Sidebar({
  viewMode = 'workspace',
  onSelectView,
  hasAnalysis,
  onNewAnalysis,
  isMobileOpen,
  onCloseMobile,
  projectCount = 0,
  user,
}) {
  const [collapsed, setCollapsed] = useState(false);

  const isCompact = collapsed && !isMobileOpen;

  useEffect(() => {
    if (!isMobileOpen || typeof document === 'undefined') {
      return undefined;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCloseMobile?.();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileOpen, onCloseMobile]);

  const content = (
    <div className="flex h-full flex-col bg-[#FFFFFF] text-[#111111]">
      <div
        className={`flex h-14 items-center border-b border-[#E8E8E6] ${
          isCompact ? 'justify-end px-2' : 'justify-between px-4'
        }`}
      >
        {!isCompact && <button
          type="button"
          onClick={() => {
            onSelectView?.('workspace');
            onCloseMobile?.();
          }}
          className="flex items-center gap-2.5 overflow-hidden text-left"
        >
          <span className="text-sm font-semibold tracking-tight text-[#111111]">BriefReady</span>
        </button>}

        {isMobileOpen && onCloseMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded p-1.5 text-[#555555] transition hover:bg-[#F4F4F2] hover:text-[#111111] lg:hidden"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-expanded={!isCompact}
            aria-label={isCompact ? 'Expand navigation sidebar' : 'Collapse navigation sidebar'}
            title={isCompact ? 'Expand navigation' : 'Collapse navigation'}
            className="hidden rounded p-1 text-[#666666] transition hover:bg-[#F4F4F2] hover:text-[#111111] lg:inline-flex"
          >
            {isCompact ? (
              <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {(hasAnalysis || viewMode !== 'workspace') && (
        <div className={isCompact ? 'p-2' : 'px-3 pt-3 pb-1'}>
          <button
            type="button"
            onClick={() => {
              onNewAnalysis();
              onCloseMobile?.();
            }}
            title="New Analysis"
            className={`flex w-full items-center justify-center gap-1.5 rounded-md border border-[#D2D2CF] bg-[#FAFAFA] text-xs font-medium text-[#111111] transition hover:border-[#111111] hover:bg-[#F2F2F0] ${
              isCompact ? 'h-9 px-0' : 'px-3 py-2'
            }`}
          >
            <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
            {!isCompact && <span>New Analysis</span>}
          </button>
        </div>
      )}

      <nav aria-label="Workspace navigation" className="flex-1 space-y-5 overflow-y-auto px-2.5 py-3">
        {onSelectView && (
          <div>
            {!isCompact && (
              <p className="px-2 pb-1.5 font-mono text-[10px] font-medium uppercase tracking-widest text-[#666666]">
                Navigation
              </p>
            )}
            <ul className="space-y-0.5">
              <li>
                <button
                  type="button"
                  title="Workspace"
                  onClick={() => {
                    onSelectView('workspace');
                    onCloseMobile?.();
                  }}
                  aria-current={viewMode === 'workspace' ? 'page' : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-xs transition ${
                    isCompact ? 'justify-center px-0' : ''
                  } ${
                    viewMode === 'workspace'
                      ? 'bg-[#F4F4F2] font-medium text-[#111111]'
                      : 'text-[#555555] hover:bg-[#FAFAFA] hover:text-[#111111]'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  {!isCompact && <span>Workspace</span>}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  title="My Projects"
                  onClick={() => {
                    onSelectView('projects');
                    onCloseMobile?.();
                  }}
                  aria-current={viewMode === 'projects' ? 'page' : undefined}
                  className={`flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-xs transition ${
                    isCompact ? 'justify-center px-0' : 'justify-between'
                  } ${
                    viewMode === 'projects'
                      ? 'bg-[#F4F4F2] font-medium text-[#111111]'
                      : 'text-[#555555] hover:bg-[#FAFAFA] hover:text-[#111111]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <FolderKanban className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    {!isCompact && <span>Projects</span>}
                  </span>
                  {!isCompact && projectCount > 0 && (
                    <span className="font-mono text-[11px] text-[#666666] tabular-nums">{projectCount}</span>
                  )}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  title="Client Reviews"
                  onClick={() => {
                    onSelectView('reviews');
                    onCloseMobile?.();
                  }}
                  aria-current={viewMode === 'reviews' ? 'page' : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-xs transition ${
                    isCompact ? 'justify-center px-0' : ''
                  } ${
                    viewMode === 'reviews'
                      ? 'bg-[#F4F4F2] font-medium text-[#111111]'
                      : 'text-[#555555] hover:bg-[#FAFAFA] hover:text-[#111111]'
                  }`}
                >
                  <Users className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  {!isCompact && <span>Client Reviews</span>}
                </button>
              </li>
            </ul>
          </div>
        )}

      </nav>

      {user && (
        <div className="border-t border-[#E8E8E6] p-2.5">
          <div className={`flex items-center gap-2 px-1 ${isCompact ? 'justify-center' : ''}`} title={user.name}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F1F3F3] text-xs font-semibold text-[#303438]" aria-hidden="true">
              {(user.name || 'U').trim().charAt(0).toUpperCase()}
            </span>
            {!isCompact && (
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#17191B]">{user.name}</p>
                <p className="truncate text-[11px] text-[#5F6870]">
                  {user.demo ? 'Demo workspace' : 'Saved in this browser'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside
        className={`hidden transition-[width] duration-200 lg:sticky lg:top-0 lg:block lg:h-screen lg:shrink-0 lg:border-r lg:border-[#E8E8E6] ${
          isCompact ? 'lg:w-16' : 'lg:w-[224px]'
        }`}
      >
        {!isMobileOpen && content}
      </aside>

      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div className="fixed inset-0 bg-[#111111]/35" onClick={onCloseMobile} aria-hidden="true" />
          <div className="relative z-10 h-full w-64 max-w-[85vw] border-r border-[#E8E8E6] bg-[#FFFFFF] shadow-xl">
            {content}
          </div>
        </div>
      )}
    </>
  );
}
