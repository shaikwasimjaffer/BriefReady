import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CopyActionsBar from './CopyActionsBar';

describe('CopyActionsBar', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders all copy actions, produces exact markdown output, and supports Escape keyboard close', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const sampleAnalysis = {
      originalRequest: 'Build a clinic appointment portal.',
      resolvedProjectType: 'Website / Web Application',
      projectTypeConfidence: 'HIGH',
      executiveSummary: 'Patient appointment website.',
      requirements: [
        {
          requirement: 'Online booking',
          classification: 'CONFIRMED',
          semanticCategory: 'FUNCTIONAL_REQUIREMENT',
          reason: 'Explicitly requested.',
          sourceEvidence: {
            sourceQuote: 'appointment portal',
            sourceStart: 15,
            sourceEnd: 33,
            verificationStatus: 'VERIFIED',
          },
        },
      ],
      vagueExpressions: [],
      missingInformationChecklist: [],
      clarificationQuestions: [
        {
          question: 'Which calendar system?',
          priority: 'HIGH',
          relatedRequirement: 'Online booking',
          whyItMatters: 'Avoids double booking.',
          impactIfUnanswered: 'Blocks integration.',
        },
      ],
      brief: {
        projectOverview: 'Clinic booking site.',
        projectObjective: 'Allow online appointments.',
        targetUsers: 'Patients',
        confirmedRequirements: ['Online booking'],
        unclearRequirements: [],
        missingInformation: [],
        functionalRequirements: ['Online booking'],
        nonFunctionalRequirements: [],
        technicalConstraints: [],
        deliverables: ['Booking Website'],
        dependencies: [],
        clarificationQuestions: ['[HIGH] Which calendar system?'],
        assumptionsRequiringConfirmation: [],
        acceptanceCriteria: 'Booking succeeds cleanly.',
        openDecisions: [],
        timelineAndMilestones: 'To be confirmed.',
      },
      deliverablesChecklist: [
        { title: 'Booking Website', status: 'Confirmed', completed: false, includedFunctionalFeatures: [] },
      ],
    };

    render(<CopyActionsBar analysis={sampleAnalysis} />);
    const summary = screen.getByText('Copy', { exact: true }).closest('summary');
    expect(summary).toHaveAttribute('aria-label', 'Copy formatted project outputs');
    fireEvent.click(summary);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /copy project brief/i }));
    });
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Clinic booking site.'));
    expect(screen.getByText('Copied!')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /copy full analysis/i }));
    });
    expect(writeText).toHaveBeenLastCalledWith(expect.stringContaining('# BriefReady Analysis Report'));

    const details = summary.closest('details');
    details.open = true;
    fireEvent.keyDown(details, { key: 'Escape' });
    expect(details.open).toBe(false);
  });

  it('handles missing or empty analysis fields gracefully without throwing undefined', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    render(<CopyActionsBar analysis={null} />);
    fireEvent.click(screen.getByText('Copy', { exact: true }));

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /copy full analysis/i }));
    });

    const copied = writeText.mock.calls[0][0];
    expect(copied).toContain('To be confirmed.');
    expect(copied).not.toContain('undefined');
    expect(copied).not.toContain('null');
  });

  it('displays clear alert and recovers when clipboard permissions are denied', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('Permission denied')) },
      configurable: true,
    });
    document.execCommand = vi.fn(() => false);

    render(<CopyActionsBar analysis={{}} />);
    fireEvent.click(screen.getByText('Copy', { exact: true }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /copy requirements/i }));
    });

    expect(screen.getByRole('alert')).toHaveTextContent(/clipboard access was blocked/i);
    expect(screen.getByRole('button', { name: /copy requirements/i })).not.toBeDisabled();
  });

  it('prevents concurrent duplicate copy triggers while a clipboard write is pending', async () => {
    let resolveCopy;
    const writeText = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveCopy = resolve;
        })
    );
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    render(<CopyActionsBar analysis={{ requirements: [] }} />);
    fireEvent.click(screen.getByText('Copy', { exact: true }));

    const reqBtn = screen.getByRole('button', { name: /copy requirements/i });
    fireEvent.click(reqBtn);
    expect(reqBtn).toBeDisabled();
    fireEvent.click(reqBtn);
    expect(writeText).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveCopy();
    });
    await waitFor(() => expect(screen.getByText('Copied!')).toBeInTheDocument());
  });
});
