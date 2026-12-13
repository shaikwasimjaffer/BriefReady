import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import WorkspaceHeader from './WorkspaceHeader';

function renderHeader(overrides = {}) {
  const props = {
    viewMode: 'workspace',
    analysis: { resolvedProjectType: 'Website / Web Application' },
    activeProject: { title: 'Clinic website', currentVersionNumber: 1 },
    reviewCount: 0,
    user: { name: 'Judge Demo', demo: true },
    onSaveProject: vi.fn(),
    onOpenVersions: vi.fn(),
    onOpenShareReview: vi.fn(),
    onOpenExportIntegrations: vi.fn(),
    onReset: vi.fn(),
    onLogout: vi.fn(),
    ...overrides,
  };

  return { ...render(<WorkspaceHeader {...props} />), props };
}

describe('WorkspaceHeader', () => {
  it('keeps a single contextual primary action and groups the other project actions', () => {
    renderHeader();
    const disclosures = document.querySelectorAll('details');
    const actionsDisclosure = disclosures[0];
    const trigger = actionsDisclosure.querySelector('summary');

    expect(screen.getByRole('button', { name: 'Share review' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save v2' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /export brief/i })).not.toBeInTheDocument();
    expect(trigger).toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.getByRole('group', { name: 'Project actions' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export and integrations' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Version history' })).toBeInTheDocument();
  });

  it('closes the actions disclosure on Escape and restores focus to its trigger', () => {
    renderHeader();
    const trigger = document.querySelector('details summary');

    fireEvent.click(trigger);
    expect(trigger.closest('details')).toHaveProperty('open', true);

    fireEvent.keyDown(trigger, { key: 'Escape' });

    expect(trigger.closest('details')).toHaveProperty('open', false);
    expect(document.activeElement).toBe(trigger);
  });

  it('runs a secondary action and closes the menu', () => {
    const { props } = renderHeader();
    const trigger = document.querySelector('details summary');
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: 'Version history' }));

    expect(props.onOpenVersions).toHaveBeenCalledOnce();
    expect(trigger.closest('details')).toHaveProperty('open', false);
  });
});
