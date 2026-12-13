import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Sidebar from './Sidebar';

function renderSidebar(overrides = {}) {
  const props = {
    viewMode: 'workspace',
    onSelectView: vi.fn(),
    hasAnalysis: false,
    onNewAnalysis: vi.fn(),
    isMobileOpen: false,
    onCloseMobile: vi.fn(),
    projectCount: 0,
    user: null,
    onLogout: vi.fn(),
    ...overrides,
  };
  return { ...render(<Sidebar {...props} />), props };
}

describe('Sidebar', () => {
  it('hides section anchors until an analysis is active to avoid cluttered disabled nav items', () => {
    renderSidebar({ hasAnalysis: false });

    expect(screen.queryByText('In this brief')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^overview$/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^workspace$/i })).toHaveAttribute('aria-current', 'page');
  });

  it('keeps project sections in the workspace tabs and groups handoff actions in the project toolbar', () => {
    renderSidebar({
      hasAnalysis: true,
      activeSection: 'requirements',
      counts: { confirmed: 3, unclear: 1, missing: 0 },
      missingCount: 2,
      questionsCount: 4,
      deliverablesCount: 5,
    });

    expect(screen.queryByText('In this brief')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^requirements$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /exports & jira/i })).not.toBeInTheDocument();
  });

  it('toggles desktop/tablet sidebar collapse and expand', () => {
    renderSidebar({ hasAnalysis: true });

    const collapseBtn = screen.getByRole('button', { name: /collapse navigation sidebar/i });
    expect(collapseBtn).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(collapseBtn);

    const expandBtn = screen.getByRole('button', { name: /expand navigation sidebar/i });
    expect(expandBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('In this brief')).not.toBeInTheDocument();

    fireEvent.click(expandBtn);
    expect(screen.queryByText('In this brief')).not.toBeInTheDocument();
  });

  it('locks body scroll and closes on Escape or backdrop click in mobile drawer mode', () => {
    const { props, unmount } = renderSidebar({ isMobileOpen: true });

    expect(document.body.style.overflow).toBe('hidden');
    expect(screen.getByRole('dialog', { name: /navigation menu/i })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(props.onCloseMobile).toHaveBeenCalledTimes(1);

    const dialog = screen.getByRole('dialog', { name: /navigation menu/i });
    const backdrop = dialog.firstElementChild;
    fireEvent.click(backdrop);
    expect(props.onCloseMobile).toHaveBeenCalledTimes(2);

    unmount();
    expect(document.body.style.overflow).toBe('');
  });

  it('shows clean user session status in footer only when signed in', () => {
    const { rerender } = renderSidebar({ user: null });
    expect(screen.queryByRole('button', { name: /sign out from sidebar/i })).not.toBeInTheDocument();

    rerender(
      <Sidebar
        viewMode="workspace"
        onSelectView={vi.fn()}
        hasAnalysis={false}
        onNewAnalysis={vi.fn()}
        isMobileOpen={false}
        onCloseMobile={vi.fn()}
        user={{ id: 'demo', name: 'Judge Demo', demo: true }}
      />
    );
    expect(screen.getByText('Demo workspace')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /sign out from sidebar/i })).not.toBeInTheDocument();
  });
});
