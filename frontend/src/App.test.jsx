import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

const MOCK_ANALYSIS_RESPONSE = {
  originalRequest: 'Build a modern clinic website with online booking.',
  requestedProjectType: 'WEBSITE_WEB_APP',
  resolvedProjectType: 'Website / Web Application',
  projectTypeConfidence: 'EXPLICIT',
  projectTypeRationale: 'Explicitly selected by the user as Website / Web Application.',
  executiveSummary: 'The client wants a clinic website with online appointment booking.',
  requirements: [
    {
      requirement: 'Online appointment booking',
      classification: 'CONFIRMED',
      sourceEvidence: {
        sourceQuote: 'online booking',
        sourceStart: 35,
        sourceEnd: 49,
        verificationStatus: 'VERIFIED',
        verificationWarning: null,
      },
      reason: 'Explicitly stated in client message.',
    },
    {
      requirement: 'Modern visual design',
      classification: 'UNCLEAR',
      sourceEvidence: {
        sourceQuote: 'modern',
        sourceStart: 8,
        sourceEnd: 14,
        verificationStatus: 'VERIFIED',
        verificationWarning:
          'Supplied source positions did not match the quotation; canonical server positions were calculated.',
      },
      reason: 'No measurable visual standard provided.',
    },
  ],
  counts: {
    confirmed: 1,
    unclear: 1,
    missing: 0,
    verified: 2,
    unverified: 0,
  },
  vagueExpressions: [
    {
      phrase: 'modern',
      whyUnclear: 'Does not specify visual references or layout standards.',
      clarificationDirection: 'Ask for 2-3 reference websites.',
    },
  ],
  missingInformationChecklist: [
    {
      id: 'web-hosting',
      topic: 'Hosting, domain, and deployment environment',
      reason: 'Target hosting determines deployment setup.',
      status: 'To be confirmed.',
      relevantDimensions: ['TECHNICAL_ARCHITECTURE', 'DELIVERY_TIMELINE'],
    },
  ],
  clarificationQuestions: [
    {
      id: 'q-1',
      question: 'Where will the website be hosted and who owns the domain?',
      priority: 'HIGH',
      whyItMatters: 'Affects deployment and handoff.',
      impactIfUnanswered: 'Could delay launch.',
      relatedRequirement: 'Hosting, domain, and deployment environment',
      impactDimensions: ['TECHNICAL_ARCHITECTURE', 'DELIVERY_TIMELINE'],
    },
  ],
  brief: {
    projectOverview: 'Clinic website with online booking.',
    projectObjective: 'Allow patients to book clinic appointments online.',
    targetUsers: 'Clinic patients',
    confirmedRequirements: ['Online appointment booking'],
    unclearRequirements: ['Modern visual design (No measurable visual standard provided.)'],
    missingInformation: ['Hosting, domain, and deployment environment'],
    functionalRequirements: ['Online appointment booking'],
    nonFunctionalRequirements: ['To be confirmed.'],
    technicalConstraints: ['To be confirmed.'],
    deliverables: ['Appointment booking website'],
    dependencies: ['To be confirmed.'],
    clarificationQuestions: ['[HIGH] Where will the website be hosted and who owns the domain?'],
    assumptionsRequiringConfirmation: ['To be confirmed.'],
    acceptanceCriteria: 'To be confirmed.',
    openDecisions: ['Modern visual design — To be confirmed.'],
    timelineAndMilestones: 'To be confirmed.',
  },
  deliverablesChecklist: [
    {
      id: 'del-1',
      title: 'Appointment booking website',
      description: 'Appointment booking website',
      sourceRequirementOrReason: 'Verified client request: Online appointment booking',
      status: 'Confirmed',
      relatedClarification: null,
      completed: false,
    },
  ],
  humanReviewNotice: 'Human review required before sharing with a client.',
};

describe('BriefReady App', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
  });

  it('renders application shell and validates blank submission', async () => {
    render(<App />);
    expect(screen.getByText('BriefReady')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /analyze request/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /please enter a client request/i
    );
  });

  it('handles loading state and backend error state without fabricating results', async () => {
    let rejectOrResolve;
    const pendingPromise = new Promise((resolve) => {
      rejectOrResolve = resolve;
    });
    globalThis.fetch = vi.fn().mockReturnValue(pendingPromise);

    render(<App />);
    fireEvent.change(screen.getByLabelText(/original client message/i), {
      target: { value: 'Build a clinic website.' },
    });
    fireEvent.change(screen.getByLabelText(/project category/i), {
      target: { value: 'WEBSITE_WEB_APP' },
    });

    fireEvent.click(screen.getByRole('button', { name: /analyze request/i }));
    expect(screen.getByRole('button', { name: /analyzing request/i })).toBeDisabled();

    rejectOrResolve({
      ok: false,
      status: 503,
      json: async () => ({ message: 'AI provider API key is not configured.' }),
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /AI provider API key is not configured/i
    );
    expect(screen.queryByText(/executive summary/i)).not.toBeInTheDocument();
  });

  it('renders analysis results, supports editing with user-edited badges, checklist status edits, copy, and reset', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => structuredClone(MOCK_ANALYSIS_RESPONSE),
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /load sample request/i }));
    fireEvent.click(screen.getByRole('button', { name: /analyze request/i }));

    expect(await screen.findByText(/executive summary/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Requirement description 1')).toHaveValue('Online appointment booking');
    expect(screen.getAllByText(/online booking/i).length).toBeGreaterThan(0);

    // Edit requirement description and check user-edited indicator
    const reqInput = screen.getByLabelText('Requirement description 1');
    fireEvent.change(reqInput, { target: { value: 'Patient appointment booking' } });
    expect(reqInput).toHaveValue('Patient appointment booking');
    expect(screen.getByText('Edited by user')).toBeInTheDocument();

    // Reclassify requirement and ensure original server VERIFIED status is preserved
    const classSelect = screen.getByLabelText('Classification for requirement 1');
    fireEvent.change(classSelect, { target: { value: 'UNCLEAR' } });
    expect(classSelect).toHaveValue('UNCLEAR');
    expect(screen.getByText('Server: CONFIRMED')).toBeInTheDocument();
    expect(screen.getAllByText('VERIFIED').length).toBe(2);

    // Toggle deliverable completion, change status, and add a new deliverable
    const checkbox = screen.getByLabelText(/mark deliverable appointment booking website complete/i);
    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();

    const statusSelect = screen.getByLabelText('Deliverable status 1');
    fireEvent.change(statusSelect, { target: { value: 'To be confirmed' } });
    expect(statusSelect).toHaveValue('To be confirmed');

    fireEvent.change(screen.getByLabelText(/new deliverable description/i), {
      target: { value: 'Deployment handoff guide' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add deliverable/i }));
    expect(screen.getByDisplayValue('Deployment handoff guide')).toBeInTheDocument();

    // Copy Requirements & Copy Project Brief
    fireEvent.click(screen.getByRole('button', { name: /copy requirements/i }));
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText('Copied!')).toBeInTheDocument();

    // Reset and start new analysis
    fireEvent.click(screen.getByRole('button', { name: /new analysis/i }));
    expect(screen.queryByText(/executive summary/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/original client message/i)).toHaveValue('');
  });
});
