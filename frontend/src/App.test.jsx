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
        verificationStatus: 'POSITION_CORRECTED',
        verificationWarning: 'Model-supplied offsets did not match; canonical server positions were calculated.',
      },
      reason: 'No measurable visual standard provided.',
    },
  ],
  counts: {
    confirmed: 1,
    unclear: 1,
    missing: 0,
    verified: 2,
    positionCorrected: 1,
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
      explanation: 'Hosting provider and DNS ownership are not specified.',
      whyItMatters: 'Target hosting determines deployment setup.',
      relatedRequirement: 'Deployment & hosting',
      decisionCategory: 'OPTIONAL_SCOPE_DECISION',
      status: 'To be confirmed.',
      relevantDimensions: ['DELIVERY_TIMELINE'],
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
    deliverables: ['Online appointment booking (Confirmed)', 'Modern visual design (Clarification Needed) (To be confirmed)'],
    dependencies: ['To be confirmed.'],
    clarificationQuestions: ['[HIGH] Where will the website be hosted and who owns the domain?'],
    assumptionsRequiringConfirmation: ['To be confirmed.'],
    acceptanceCriteria: 'To be confirmed.',
    openDecisions: [
      'Modern visual design — To be confirmed.',
      'Hosting, domain, and deployment environment — To be confirmed.',
    ],
    timelineAndMilestones: 'To be confirmed.',
  },
  deliverablesChecklist: [
    {
      id: 'del-1',
      title: 'Online appointment booking',
      description: 'Online appointment booking',
      sourceRequirementOrReason: 'Confirmed requirement: "online booking"',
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
    expect(await screen.findByRole('alert')).toHaveTextContent(/please enter a client request/i);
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

    expect(await screen.findByRole('alert')).toHaveTextContent(/AI provider API key is not configured/i);
    expect(screen.queryByText(/executive summary/i)).not.toBeInTheDocument();
  });

  it('flags edited requirements as unverified edit interpretations while preserving original server evidence and syncing brief/deliverables', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => structuredClone(MOCK_ANALYSIS_RESPONSE),
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /load sample request/i }));
    fireEvent.click(screen.getByRole('button', { name: /analyze request/i }));

    expect(await screen.findByText(/executive summary/i)).toBeInTheDocument();

    // Edit requirement text -> original server VERIFIED quote & positions remain intact,
    // AND an explicit re-review warning + original text reference appear
    const reqInput = screen.getByLabelText('Requirement description 1');
    fireEvent.change(reqInput, { target: { value: 'Patient appointment booking with SMS' } });
    expect(screen.getByText('Edited by user')).toBeInTheDocument();
    expect(screen.getByText('Edited — Re-review required')).toBeInTheDocument();
    expect(screen.getByText(/Original server-extracted text:/i)).toBeInTheDocument();
    expect(screen.getByText(/not been independently re-verified/i)).toBeInTheDocument();
    expect(screen.getByText('VERIFIED')).toBeInTheDocument();

    // Reclassify CONFIRMED -> UNCLEAR -> brief Confirmed Requirements & Functional Requirements sync automatically
    const classSelect = screen.getByLabelText('Classification for requirement 1');
    fireEvent.change(classSelect, { target: { value: 'UNCLEAR' } });
    expect(screen.getByText('Server: CONFIRMED')).toBeInTheDocument();
    expect(screen.getByLabelText(/4\. Confirmed Requirements/i)).toHaveValue('To be confirmed.');
    expect(screen.getByLabelText(/7\. Functional Requirements/i)).toHaveValue('To be confirmed.');
    expect(screen.getByLabelText(/5\. Unclear Requirements/i).value).toContain(
      'Patient appointment booking with SMS'
    );
    expect(screen.getByLabelText('Deliverable status 1')).toHaveValue('To be confirmed');

    // Mark edit reviewed -> warning switches to reviewed state
    fireEvent.click(screen.getByRole('button', { name: /mark edit reviewed/i }));
    expect(screen.getByText('Edit Reviewed')).toBeInTheDocument();

    // Manually edit brief section, then remove requirement -> brief edit is preserved and flagged Outdated with Refresh button
    const unclearBriefBox = screen.getByLabelText(/5\. Unclear Requirements/i);
    fireEvent.change(unclearBriefBox, { target: { value: 'Custom reviewer note' } });
    fireEvent.click(screen.getAllByRole('button', { name: /remove requirement/i })[0]);

    expect(unclearBriefBox).toHaveValue('Custom reviewer note');
    expect(screen.getByText('Outdated')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /refresh outdated sections/i }));
    expect(unclearBriefBox.value).not.toContain('Custom reviewer note');
  });

  it('supports adding/toggling deliverables, copying results without Gemini calls, and full reset', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => structuredClone(MOCK_ANALYSIS_RESPONSE),
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /load sample request/i }));
    fireEvent.click(screen.getByRole('button', { name: /analyze request/i }));

    expect(await screen.findByText(/executive summary/i)).toBeInTheDocument();
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);

    // Toggle deliverable completion, change status, and add a custom deliverable
    const checkbox = screen.getByLabelText(/mark deliverable online appointment booking complete/i);
    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();

    fireEvent.change(screen.getByLabelText(/new deliverable description/i), {
      target: { value: 'Deployment handoff guide' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add deliverable/i }));
    expect(screen.getByLabelText('Deliverable title 2')).toHaveValue('Deployment handoff guide');
    expect(screen.getByLabelText(/10\. Deliverables/i).value).toContain('Deployment handoff guide');

    // No extra Gemini requests triggered during edits
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);

    // Copy Project Brief & Copy Requirements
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
