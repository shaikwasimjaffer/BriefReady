import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

function selectAnalysisTab(name) {
  fireEvent.click(screen.getByRole('tab', { name: new RegExp(name, 'i') }));
}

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

  it('renders application shell, disables blank Analyze button, and validates whitespace submission via Enter', async () => {
    render(<App />);
    expect(screen.getByText('BriefReady')).toBeInTheDocument();

    const analyzeBtn = screen.getByRole('button', { name: /analyze request/i });
    expect(analyzeBtn).toBeDisabled();

    const textarea = screen.getByLabelText(/^(client request|paste the conversation)$/i);
    fireEvent.keyDown(textarea, { key: 'Enter', code: 'Enter' });
    expect(await screen.findByRole('alert')).toHaveTextContent(/please enter a client request/i);

    fireEvent.change(textarea, { target: { value: '   ' } });
    expect(analyzeBtn).toBeDisabled();

    fireEvent.keyDown(textarea, { key: 'Enter' });
    expect(await screen.findByRole('alert')).toHaveTextContent(/please enter a client request/i);
  });

  it('handles loading state and backend error state without fabricating results', async () => {
    let rejectOrResolve;
    const pendingPromise = new Promise((resolve) => {
      rejectOrResolve = resolve;
    });
    globalThis.fetch = vi.fn().mockReturnValue(pendingPromise);

    render(<App />);
    fireEvent.change(screen.getByLabelText(/^(client request|paste the conversation)$/i), {
      target: { value: 'Build a clinic website.' },
    });
    fireEvent.change(screen.getByLabelText(/project type/i), {
      target: { value: 'WEBSITE_WEB_APP' },
    });

    fireEvent.click(screen.getByRole('button', { name: /analyze request/i }));
    expect(screen.getByRole('button', { name: /analyzing/i })).toBeDisabled();

    rejectOrResolve({
      ok: false,
      status: 503,
      json: async () => ({ message: 'AI provider API key is not configured.' }),
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(/AI provider API key is not configured/i);
    expect(screen.queryByRole('heading', { name: /project summary/i })).not.toBeInTheDocument();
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

    expect(await screen.findByRole('heading', { name: /project summary/i })).toBeInTheDocument();
    selectAnalysisTab('Requirements');

    // Edit requirement text -> original server VERIFIED quote & positions remain intact,
    // AND an explicit re-review warning + original text reference appear
    const reqInput = screen.getByLabelText('Requirement description 1');
    fireEvent.change(reqInput, { target: { value: 'Patient appointment booking with SMS' } });
    expect(screen.getByText('Edited by user')).toBeInTheDocument();
    expect(screen.getByText('Edited — Re-review required')).toBeInTheDocument();
    expect(screen.getByText(/Original server-extracted text:/i)).toBeInTheDocument();
    expect(screen.getByText(/not been independently re-verified/i)).toBeInTheDocument();
    expect(screen.getByText('Source quote matched')).toBeInTheDocument();

    // Reclassify CONFIRMED -> UNCLEAR -> brief Confirmed Requirements & Functional Requirements sync automatically
    const classSelect = screen.getByLabelText('Classification for requirement 1');
    fireEvent.change(classSelect, { target: { value: 'UNCLEAR' } });
    expect(screen.getByText('Server: CONFIRMED')).toBeInTheDocument();
    selectAnalysisTab('Project brief');
    expect(screen.getByLabelText(/4\. Confirmed Requirements/i)).toHaveValue('To be confirmed.');
    expect(screen.getByLabelText(/7\. Functional Requirements/i)).toHaveValue('To be confirmed.');
    expect(screen.getByLabelText(/5\. Unclear Requirements/i).value).toContain(
      'Patient appointment booking with SMS'
    );
    selectAnalysisTab('Deliverables');
    expect(screen.getByLabelText('Deliverable status 1')).toHaveValue('To be confirmed');

    // Mark edit reviewed -> warning switches to reviewed state
    selectAnalysisTab('Requirements');
    fireEvent.click(screen.getByRole('button', { name: /mark edit reviewed/i }));
    expect(screen.getByText('Edit Reviewed')).toBeInTheDocument();

    // Manually edit brief section, then remove requirement -> brief edit is preserved and flagged Outdated with Refresh button
    selectAnalysisTab('Project brief');
    const unclearBriefBox = screen.getByLabelText(/5\. Unclear Requirements/i);
    fireEvent.change(unclearBriefBox, { target: { value: 'Custom reviewer note' } });
    selectAnalysisTab('Requirements');
    fireEvent.click(screen.getAllByRole('button', { name: /remove requirement/i })[0]);

    selectAnalysisTab('Project brief');
    expect(screen.getByLabelText(/5\. Unclear Requirements/i)).toHaveValue('Custom reviewer note');
    expect(screen.getByText('Outdated')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /refresh outdated sections/i }));
    expect(screen.getByLabelText(/5\. Unclear Requirements/i).value).not.toContain('Custom reviewer note');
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

    expect(await screen.findByRole('heading', { name: /project summary/i })).toBeInTheDocument();
    const analysisCallsBeforeEdits = globalThis.fetch.mock.calls.filter(([url]) =>
      String(url).includes('/api/analysis')
    );
    expect(analysisCallsBeforeEdits).toHaveLength(1);

    // Toggle deliverable completion, change status, and add a custom deliverable
    selectAnalysisTab('Deliverables');
    const checkbox = screen.getByLabelText(/mark deliverable online appointment booking complete/i);
    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();

    fireEvent.change(screen.getByLabelText(/new deliverable description/i), {
      target: { value: 'Deployment handoff guide' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add deliverable/i }));
    expect(screen.getByLabelText('Deliverable title 2')).toHaveValue('Deployment handoff guide');
    selectAnalysisTab('Project brief');
    expect(screen.getByLabelText(/10\. Deliverables/i).value).toContain('Deployment handoff guide');

    // No extra Gemini requests triggered during edits
    const analysisCallsAfterEdits = globalThis.fetch.mock.calls.filter(([url]) =>
      String(url).includes('/api/analysis')
    );
    expect(analysisCallsAfterEdits).toHaveLength(1);

    // Copy Project Brief & Copy Requirements
    selectAnalysisTab('Overview');
    fireEvent.click(screen.getByText('Copy', { exact: true }));
    fireEvent.click(screen.getByRole('button', { name: /copy requirements/i }));
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText('Copied!')).toBeInTheDocument();

    // Reset and start new analysis (confirms destructive reset dialog)
    fireEvent.click(screen.getByRole('button', { name: /new analysis/i }));
    expect(screen.getByRole('dialog', { name: /start a new analysis/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /start new analysis/i }));
    expect(screen.queryByRole('heading', { name: /project summary/i })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^(client request|paste the conversation)$/i)).toHaveValue('');
  });

  it('prevents Build a website from leaking into Technical Constraints and copies edited brief, questions, deliverables, and unverified quotes cleanly', async () => {
    const websiteBaselineMock = {
      originalRequest: 'Build a modern website quickly.',
      requestedProjectType: 'AUTO_DETECT',
      resolvedProjectType: 'Website / Web Application',
      projectTypeConfidence: 'HIGH',
      projectTypeRationale: 'Explicitly mentions website.',
      executiveSummary:
        'The client requested a modern website built quickly. Website is confirmed; design standards and timeline are unclear.',
      requirements: [
        {
          requirement: 'Build a website',
          classification: 'CONFIRMED',
          sourceEvidence: {
            sourceQuote: 'website',
            sourceStart: 15,
            sourceEnd: 22,
            verificationStatus: 'VERIFIED',
            verificationWarning: null,
          },
          reason: 'Explicitly stated deliverable.',
        },
        {
          requirement: 'Invented payment gateway',
          classification: 'UNCLEAR',
          sourceEvidence: {
            sourceQuote: 'Stripe',
            sourceStart: null,
            sourceEnd: null,
            verificationStatus: 'UNVERIFIED',
            verificationWarning: 'Source quotation does not appear verbatim in the original request.',
          },
          reason: 'Unverified model suggestion.',
        },
      ],
      counts: {
        confirmed: 1,
        unclear: 1,
        missing: 0,
        verified: 1,
        positionCorrected: 0,
        unverified: 1,
      },
      vagueExpressions: [],
      missingInformationChecklist: [],
      clarificationQuestions: [
        {
          id: 'q-1',
          question: 'By what target date should the website be completed?',
          priority: 'HIGH',
          whyItMatters: 'Timeline affects scope.',
          impactIfUnanswered: 'No target milestone.',
          relatedRequirement: 'Delivery timeline',
          impactDimensions: ['DELIVERY_TIMELINE'],
        },
        {
          id: 'q-2',
          question: 'Who is the intended audience for the website?',
          priority: 'MEDIUM',
          whyItMatters: 'Guides content and workflows.',
          impactIfUnanswered: 'User workflows remain unknown.',
          relatedRequirement: 'Target audience',
          impactDimensions: ['PROJECT_SCOPE'],
        },
      ],
      brief: {
        projectOverview: 'Build a modern website quickly.',
        projectObjective: 'Build a website.',
        targetUsers: 'To be confirmed.',
        confirmedRequirements: ['Build a website'],
        unclearRequirements: ['Invented payment gateway (Unverified model suggestion.)'],
        missingInformation: ['None identified.'],
        functionalRequirements: ['To be confirmed.'],
        nonFunctionalRequirements: ['To be confirmed.'],
        technicalConstraints: ['To be confirmed.'],
        deliverables: ['Website (Confirmed)'],
        dependencies: ['To be confirmed.'],
        clarificationQuestions: [
          '[HIGH] By what target date should the website be completed?',
          '[MEDIUM] Who is the intended audience for the website?',
        ],
        assumptionsRequiringConfirmation: ['To be confirmed.'],
        acceptanceCriteria: 'To be confirmed.',
        openDecisions: ['Invented payment gateway — To be confirmed.'],
        timelineAndMilestones: 'To be confirmed.',
      },
      deliverablesChecklist: [
        {
          id: 'del-1',
          title: 'Website',
          description: 'Build a website',
          sourceRequirementOrReason: 'Confirmed requirement: "website"',
          status: 'Confirmed',
          relatedClarification: null,
          completed: false,
        },
      ],
      humanReviewNotice: 'Human review required.',
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => structuredClone(websiteBaselineMock),
    });

    render(<App />);
    fireEvent.change(screen.getByLabelText(/^(client request|paste the conversation)$/i), {
      target: { value: 'Build a modern website quickly.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /analyze request/i }));

    await screen.findByRole('heading', { name: /project summary/i });
    selectAnalysisTab('Project brief');
    expect(await screen.findByLabelText(/9\. Technical Constraints/i)).toBeInTheDocument();

    // Editing requirement wording keeping "website" keeps Technical Constraints & Functional Requirements as To be confirmed.
    selectAnalysisTab('Requirements');
    fireEvent.change(screen.getByLabelText('Requirement description 1'), {
      target: { value: 'Website' },
    });
    selectAnalysisTab('Project brief');
    expect(screen.getByLabelText(/9\. Technical Constraints/i)).toHaveValue('To be confirmed.');
    expect(screen.getByLabelText(/7\. Functional Requirements/i)).toHaveValue('To be confirmed.');

    // Edit question 1 via explicit Edit mode, remove question 2 (does not delete question 1), edit brief objective, edit deliverable title
    selectAnalysisTab('Open questions');
    fireEvent.click(screen.getByRole('button', { name: 'Edit question 1' }));
    fireEvent.change(screen.getByLabelText('Clarification question 1'), {
      target: { value: 'What is your exact launch deadline date?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Remove question 2' }));
    expect(screen.getByLabelText('Clarification question 1')).toHaveValue('What is your exact launch deadline date?');
    expect(screen.queryByLabelText('Clarification question 2')).not.toBeInTheDocument();

    selectAnalysisTab('Project brief');
    fireEvent.change(screen.getByLabelText(/2\. Project Objective/i), {
      target: { value: 'Launch a verified business website.' },
    });
    selectAnalysisTab('Deliverables');
    fireEvent.change(screen.getByLabelText('Deliverable title 1'), {
      target: { value: 'Company Website' },
    });

    // Test every independent copy button reflects live edits and omits [null..null)
    selectAnalysisTab('Overview');
    fireEvent.click(screen.getByText('Copy', { exact: true }));
    fireEvent.click(screen.getByRole('button', { name: /copy project brief/i }));
    fireEvent.click(screen.getByRole('button', { name: /copy requirements/i }));
    fireEvent.click(screen.getByRole('button', { name: /copy questions/i }));
    fireEvent.click(screen.getByRole('button', { name: /copy deliverables/i }));
    fireEvent.click(screen.getByRole('button', { name: /copy full analysis/i }));

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(5);
    });

    const briefCopied = navigator.clipboard.writeText.mock.calls[0][0];
    const reqsCopied = navigator.clipboard.writeText.mock.calls[1][0];
    const questionsCopied = navigator.clipboard.writeText.mock.calls[2][0];
    const deliverablesCopied = navigator.clipboard.writeText.mock.calls[3][0];
    const fullCopied = navigator.clipboard.writeText.mock.calls[4][0];

    expect(briefCopied).toContain('Launch a verified business website.');
    expect(reqsCopied).not.toContain('[null..null)');
    expect(reqsCopied).toContain('Server Quote: "Stripe"');
    expect(questionsCopied).toContain('What is your exact launch deadline date?');
    expect(deliverablesCopied).toContain('Company Website (Confirmed)');
    expect(fullCopied).toContain('Launch a verified business website.');

    // Clipboard failure feedback check
    navigator.clipboard.writeText = vi.fn().mockRejectedValue(new Error('Denied'));
    document.execCommand = vi.fn().mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: /copy project brief/i }));
    expect(await screen.findByText(/clipboard access was blocked/i)).toBeInTheDocument();
  });

  it('displays separate Design and Timeline brief fields and deduplicates Target users vs Target audience on state sync', async () => {
    const syncRegressionMock = {
      originalRequest: 'Build a modern website quickly.',
      requestedProjectType: 'AUTO_DETECT',
      resolvedProjectType: 'Website / Web Application',
      projectTypeConfidence: 'HIGH',
      projectTypeRationale: 'Mentions website.',
      executiveSummary: 'Website requested; modern design and quick timeline remain unclear.',
      requirements: [
        {
          requirement: 'Website',
          classification: 'CONFIRMED',
          sourceEvidence: { sourceQuote: 'website', sourceStart: 15, sourceEnd: 22, verificationStatus: 'VERIFIED' },
          reason: 'Confirmed deliverable',
        },
        {
          requirement: 'Target users must be defined',
          classification: 'MISSING',
          sourceEvidence: { verificationStatus: 'NOT_APPLICABLE' },
          reason: 'Omitted audience',
        },
      ],
      counts: { confirmed: 1, unclear: 0, missing: 1, verified: 1, positionCorrected: 0, unverified: 0 },
      vagueExpressions: [],
      missingInformationChecklist: [
        {
          id: 'web-audience',
          topic: 'Target audience and primary user goals',
          explanation: 'Intended users omitted.',
          whyItMatters: 'Defines user journeys.',
          relatedRequirement: 'Target audience',
          decisionCategory: 'CONDITIONAL_DECISION',
          status: 'To be confirmed.',
          relevantDimensions: ['PROJECT_SCOPE'],
        },
      ],
      clarificationQuestions: [
        {
          id: 'q-1',
          question: 'What is your target delivery date, and are there any required delivery milestones?',
          priority: 'MEDIUM',
          whyItMatters: 'Schedule clarity.',
          impactIfUnanswered: 'No timeline.',
          relatedRequirement: 'Timeline',
          impactDimensions: ['DELIVERY_TIMELINE'],
        },
      ],
      brief: {
        projectOverview: 'Build a website.',
        projectObjective: 'Build a website.',
        targetUsers: 'To be confirmed.',
        confirmedRequirements: ['Website'],
        unclearRequirements: ['None identified.'],
        missingInformation: ['Target audience and primary user goals'],
        functionalRequirements: ['To be confirmed.'],
        nonFunctionalRequirements: [
          'Modern design is unclear.',
          'Specific visual standards and references are To be confirmed.',
        ],
        technicalConstraints: ['To be confirmed.'],
        deliverables: ['Website (Confirmed)'],
        dependencies: ['To be confirmed.'],
        clarificationQuestions: ['[MEDIUM] What is your target delivery date, and are there any required delivery milestones?'],
        assumptionsRequiringConfirmation: ['To be confirmed.'],
        acceptanceCriteria: 'To be confirmed.',
        openDecisions: ['Target audience and primary user goals — To be confirmed.'],
        timelineAndMilestones: 'The client requested quick delivery; actual deadline and delivery milestones are To be confirmed.',
      },
      deliverablesChecklist: [
        {
          id: 'del-1',
          title: 'Website',
          description: 'Website',
          sourceRequirementOrReason: 'Confirmed requirement: "website"',
          status: 'Confirmed',
          relatedClarification: null,
          completed: false,
        },
      ],
      humanReviewNotice: 'Human review required.',
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => structuredClone(syncRegressionMock),
    });

    render(<App />);
    fireEvent.change(screen.getByLabelText(/^(client request|paste the conversation)$/i), {
      target: { value: 'Build a modern website quickly.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /analyze request/i }));

    await screen.findByRole('heading', { name: /project summary/i });
    selectAnalysisTab('Project brief');
    const designBox = await screen.findByLabelText(/8\. Design & Non-Functional Requirements/i);
    const timelineBox = screen.getByLabelText(/Timeline and Milestones/i);
    expect(designBox.value).toContain('Modern design is unclear.');
    expect(designBox.value).not.toContain('quick');
    expect(timelineBox.value).toContain('quick delivery');
    expect(timelineBox.value).not.toContain('Modern');

    // Trigger state sync by editing requirement text and confirm missingInformation does NOT duplicate Target users
    selectAnalysisTab('Requirements');
    fireEvent.change(screen.getByLabelText('Requirement description 1'), {
      target: { value: 'Company website' },
    });
    selectAnalysisTab('Project brief');
    const missingBoxValue = screen.getByLabelText(/6\. Missing Information/i).value;
    expect(missingBoxValue).toContain('Target audience and primary user goals');
    expect(missingBoxValue).not.toContain('Target users must be defined');

    // MISSING items render "NO QUOTE REQUIRED" instead of contradicting with "NOT APPLICABLE"
    selectAnalysisTab('Requirements');
    expect(screen.queryByText('NOT APPLICABLE')).not.toBeInTheDocument();
    expect(screen.getByText('NO QUOTE REQUIRED')).toBeInTheDocument();
  });

  it('renders Primary Deliverable with nested Confirmed Functional Capabilities and excludes Target Audience from functional requirements and deliverables', async () => {
    const mobileMock = {
      originalRequest: 'Develop a mobile application for students with attendance tracking.',
      requestedProjectType: 'AUTO_DETECT',
      resolvedProjectType: 'Mobile Application',
      projectTypeConfidence: 'HIGH',
      projectTypeRationale: 'Explicitly mentions mobile application.',
      executiveSummary: 'Mobile app for students with attendance tracking.',
      requirements: [
        {
          requirement: 'Mobile application',
          classification: 'CONFIRMED',
          semanticCategory: 'PRIMARY_PROJECT_DELIVERABLE',
          sourceEvidence: { sourceQuote: 'mobile application', sourceStart: 10, sourceEnd: 28, verificationStatus: 'VERIFIED' },
          reason: 'Primary deliverable.',
        },
        {
          requirement: 'Students',
          classification: 'CONFIRMED',
          semanticCategory: 'TARGET_AUDIENCE',
          sourceEvidence: { sourceQuote: 'students', sourceStart: 33, sourceEnd: 41, verificationStatus: 'VERIFIED' },
          reason: 'Intended users.',
        },
        {
          requirement: 'Attendance tracking',
          classification: 'CONFIRMED',
          semanticCategory: 'FUNCTIONAL_REQUIREMENT',
          sourceEvidence: { sourceQuote: 'attendance tracking', sourceStart: 47, sourceEnd: 66, verificationStatus: 'VERIFIED' },
          reason: 'Core functional workflow.',
        },
      ],
      counts: { confirmed: 3, unclear: 0, missing: 0, verified: 3, positionCorrected: 0, unverified: 0 },
      vagueExpressions: [],
      missingInformationChecklist: [],
      clarificationQuestions: [],
      brief: {
        projectOverview: 'Student attendance mobile app.',
        projectObjective: 'Develop a mobile application for students with attendance tracking.',
        targetUsers: 'Students',
        confirmedRequirements: ['Mobile application', 'Students', 'Attendance tracking'],
        unclearRequirements: ['None identified.'],
        missingInformation: ['None identified.'],
        functionalRequirements: ['Attendance tracking'],
        nonFunctionalRequirements: ['To be confirmed.'],
        technicalConstraints: ['To be confirmed.'],
        deliverables: ['Mobile application (Confirmed)'],
        dependencies: ['To be confirmed.'],
        clarificationQuestions: ['No open clarification questions.'],
        assumptionsRequiringConfirmation: ['To be confirmed.'],
        acceptanceCriteria: 'To be confirmed.',
        openDecisions: ['None identified.'],
        timelineAndMilestones: 'To be confirmed.',
      },
      deliverablesChecklist: [
        {
          id: 'del-1',
          title: 'Mobile application',
          description: 'Mobile application',
          sourceRequirementOrReason: 'Confirmed primary deliverable: "mobile application"',
          status: 'Confirmed',
          relatedClarification: null,
          completed: false,
          includedFunctionalFeatures: ['Attendance tracking'],
        },
      ],
      humanReviewNotice: 'Human review required.',
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => structuredClone(mobileMock),
    });

    render(<App />);
    fireEvent.change(screen.getByLabelText(/^(client request|paste the conversation)$/i), {
      target: { value: 'Develop a mobile application for students with attendance tracking.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /analyze request/i }));

    await screen.findByRole('heading', { name: /project summary/i });
    selectAnalysisTab('Deliverables');
    expect(await screen.findByText('Confirmed Functional Capabilities Included:')).toBeInTheDocument();
    selectAnalysisTab('Requirements');
    expect(screen.getByText('Primary Deliverable')).toBeInTheDocument();
    expect(screen.getAllByText('Target Audience').length).toBeGreaterThanOrEqual(1);

    // Trigger state sync on requirement edit and ensure Students stays excluded from Functional Requirements
    fireEvent.change(screen.getByLabelText('Requirement description 3'), {
      target: { value: 'Daily attendance tracking' },
    });
    selectAnalysisTab('Project brief');
    const functionalBox = screen.getByLabelText(/7\. Functional Requirements/i);
    expect(functionalBox.value).toContain('Daily attendance tracking');
    expect(functionalBox.value).not.toContain('Students');
  });

  it('supports focused review tabs, source quote inspection, questions, and deliverables', async () => {
    const inspectorMock = {
      originalRequest: 'Develop a mobile application for students with attendance tracking.',
      requestedProjectType: 'AUTO_DETECT',
      resolvedProjectType: 'Mobile Application',
      projectTypeConfidence: 'HIGH',
      projectTypeRationale: 'Explicitly mentions mobile application.',
      executiveSummary: 'Mobile application for students with attendance tracking.',
      requirements: [
        {
          requirement: 'Mobile application',
          classification: 'CONFIRMED',
          semanticCategory: 'PRIMARY_PROJECT_DELIVERABLE',
          sourceEvidence: { sourceQuote: 'mobile application', sourceStart: 10, sourceEnd: 28, verificationStatus: 'VERIFIED' },
          reason: 'Core deliverable.',
        },
      ],
      counts: { confirmed: 1, unclear: 0, missing: 0, verified: 1, positionCorrected: 0, unverified: 0 },
      vagueExpressions: [],
      missingInformationChecklist: [
        {
          id: 'mobile-platforms',
          topic: 'Target mobile OS platform and minimum OS versions',
          explanation: 'OS versions unspecified.',
          whyItMatters: 'Shapes architecture.',
          decisionCategory: 'IMPORTANT_IMPLEMENTATION_DECISION',
          status: 'To be confirmed.',
          relevantDimensions: ['TECHNICAL_ARCHITECTURE'],
        },
      ],
      clarificationQuestions: [
        {
          id: 'q-1',
          question: 'Which minimum Android/iOS OS versions must be supported?',
          priority: 'MEDIUM',
          whyItMatters: 'Compatibility baseline.',
          impactIfUnanswered: 'API level unknown.',
          relatedRequirement: 'Target mobile OS',
          impactDimensions: ['TECHNICAL_ARCHITECTURE'],
        },
      ],
      brief: {
        projectOverview: 'Student mobile app.',
        projectObjective: 'Develop a mobile application for students with attendance tracking.',
        targetUsers: 'Students',
        confirmedRequirements: ['Mobile application'],
        unclearRequirements: ['None identified.'],
        missingInformation: ['Target mobile OS platform and minimum OS versions'],
        functionalRequirements: ['To be confirmed.'],
        nonFunctionalRequirements: ['To be confirmed.'],
        technicalConstraints: ['To be confirmed.'],
        deliverables: ['Mobile application (Confirmed)'],
        dependencies: ['To be confirmed.'],
        clarificationQuestions: ['[MEDIUM] Which minimum Android/iOS OS versions must be supported?'],
        assumptionsRequiringConfirmation: ['To be confirmed.'],
        acceptanceCriteria: 'To be confirmed.',
        openDecisions: ['Target mobile OS platform and minimum OS versions — To be confirmed.'],
        timelineAndMilestones: 'To be confirmed.',
      },
      deliverablesChecklist: [
        {
          id: 'del-1',
          title: 'Mobile application',
          description: 'Mobile application',
          sourceRequirementOrReason: 'Confirmed primary deliverable: "mobile application"',
          status: 'Confirmed',
          relatedClarification: null,
          completed: false,
          includedFunctionalFeatures: ['Attendance tracking'],
        },
      ],
      humanReviewNotice: 'Human review required.',
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => structuredClone(inspectorMock),
    });

    render(<App />);
    fireEvent.change(screen.getByLabelText(/^(client request|paste the conversation)$/i), {
      target: { value: 'Develop a mobile application for students with attendance tracking.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /analyze request/i }));

    expect(await screen.findByRole('heading', { name: /project summary/i })).toBeInTheDocument();

    // Inspect opens the original source and highlights the exact cited phrase.
    selectAnalysisTab('Requirements');
    fireEvent.click(screen.getByLabelText('Inspect requirement 1'));
    await waitFor(() => {
      expect(document.getElementById('original-client-message')).toHaveProperty('open', true);
      expect(document.querySelector('#original-client-message mark')).toHaveTextContent('mobile application');
    });

    // Question details remain directly editable in the focused questions tab.
    selectAnalysisTab('Open questions');
    fireEvent.click(screen.getByRole('button', { name: 'Edit question 1' }));
    const clarificationInput = screen.getByLabelText('Clarification question 1');
    fireEvent.change(clarificationInput, { target: { value: 'Which Android and iOS versions are required?' } });
    expect(screen.getByLabelText('Clarification question 1')).toHaveValue(
      'Which Android and iOS versions are required?'
    );

    // Select deliverable -> PropertiesPanel shows Deliverable #1 and nested functional capabilities
    selectAnalysisTab('Deliverables');
    expect(screen.getByText('Confirmed Functional Capabilities Included:')).toBeInTheDocument();
    expect(screen.getByText('Attendance tracking')).toBeInTheDocument();

    // Return to Overview through the local review tabs.
    selectAnalysisTab('Overview');
    expect(screen.getByRole('heading', { name: /project summary/i })).toBeInTheDocument();

    // Mobile nav drawer open & close
    fireEvent.click(screen.getByRole('button', { name: /open navigation menu/i }));
    expect(screen.getByRole('dialog', { name: /navigation menu/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /close navigation menu/i }));
    expect(screen.queryByRole('dialog', { name: /navigation menu/i })).not.toBeInTheDocument();
  });

  it('handles business context isolation, long clarification question editing/copying, empty ambiguity strip, sidebar scroll offset, and inspector collapse', async () => {
    const longQuestion =
      'Please clarify whether the cafe mobile website needs a live interactive menu with dietary filters, store hours and location map, table booking integration, or online pickup ordering so implementation scope can be accurately estimated before development begins.';

    const cafeMock = {
      rawRequest: 'hi i want a mobile website for cafe',
      projectType: 'AUTO_DETECT',
      resolvedProjectType: 'Website / Web Application',
      projectTypeConfidence: 'HIGH',
      projectTypeRationale: 'Explicit mobile website request.',
      requirements: [
        {
          id: 'req-1',
          requirement: 'Mobile website',
          originalRequirement: 'Mobile website',
          classification: 'CONFIRMED',
          originalClassification: 'CONFIRMED',
          semanticCategory: 'PRIMARY_PROJECT_DELIVERABLE',
          sourceEvidence: {
            sourceQuote: 'mobile website',
            sourceStart: 12,
            sourceEnd: 26,
            verificationStatus: 'VERIFIED',
          },
          reason: 'Explicit product deliverable.',
        },
        {
          id: 'req-2',
          requirement: 'Cafe',
          originalRequirement: 'Cafe',
          classification: 'CONFIRMED',
          originalClassification: 'CONFIRMED',
          semanticCategory: 'BUSINESS_CONTEXT',
          sourceEvidence: {
            sourceQuote: 'cafe',
            sourceStart: 31,
            sourceEnd: 35,
            verificationStatus: 'VERIFIED',
          },
          reason: 'Business domain context.',
        },
      ],
      counts: { confirmed: 2, unclear: 0, missing: 0, verified: 2, positionCorrected: 0, unverified: 0 },
      vagueExpressions: [],
      missingInformationChecklist: [
        {
          id: 'web-hospitality-optional',
          topic: 'Optional cafe/restaurant scope: menu display, hours/location, contact info, reservations & online ordering',
          explanation: 'Confirm which hospitality capabilities are needed.',
          whyItMatters: 'Avoids inventing unrequested features.',
          decisionCategory: 'OPTIONAL_SCOPE_DECISION',
          status: 'To be confirmed.',
          relevantDimensions: ['PROJECT_SCOPE'],
        },
      ],
      clarificationQuestions: [
        {
          id: 'q-long',
          question: longQuestion,
          priority: 'HIGH',
          whyItMatters: 'Defines total site scope.',
          impactIfUnanswered: 'Effort estimate remains uncertain.',
          relatedRequirement: 'Hospitality scope',
          impactDimensions: ['PROJECT_SCOPE', 'DEVELOPMENT_EFFORT'],
        },
      ],
      brief: {
        projectOverview: 'Client requests a mobile website for cafe.',
        projectObjective: 'Build a mobile website for a cafe.',
        targetUsers: 'To be confirmed.',
        confirmedRequirements: ['Mobile website', 'Cafe'],
        unclearRequirements: ['None identified.'],
        missingInformation: [
          'Optional cafe/restaurant scope: menu display, hours/location, contact info, reservations & online ordering',
        ],
        functionalRequirements: ['To be confirmed.'],
        nonFunctionalRequirements: ['To be confirmed.'],
        technicalConstraints: ['To be confirmed.'],
        deliverables: ['Mobile website (Confirmed)'],
        dependencies: ['To be confirmed.'],
        clarificationQuestions: [`[HIGH] ${longQuestion}`],
        assumptionsRequiringConfirmation: ['To be confirmed.'],
        acceptanceCriteria: 'To be confirmed.',
        openDecisions: [
          'Optional cafe/restaurant scope: menu display, hours/location, contact info, reservations & online ordering — To be confirmed.',
        ],
        timelineAndMilestones: 'To be confirmed.',
      },
      deliverablesChecklist: [
        {
          id: 'del-1',
          title: 'Mobile website',
          description: 'Mobile website',
          sourceRequirementOrReason: 'Confirmed primary deliverable: "mobile website"',
          status: 'Confirmed',
          relatedClarification: null,
          completed: false,
          includedFunctionalFeatures: [],
        },
      ],
      humanReviewNotice: 'Human review required.',
    };

    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });
    const scrollToSpy = vi.fn();
    window.scrollTo = scrollToSpy;

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => structuredClone(cafeMock),
    });

    render(<App />);
    fireEvent.change(screen.getByLabelText(/^(client request|paste the conversation)$/i), {
      target: { value: 'hi i want a mobile website for cafe' },
    });
    fireEvent.click(screen.getByRole('button', { name: /analyze request/i }));

    await screen.findByRole('tab', { name: /overview/i });
    selectAnalysisTab('Requirements');
    expect(await screen.findByText('Business Context')).toBeInTheDocument();

    // Empty ambiguity state shows compact neutral strip instead of full empty panel
    selectAnalysisTab('Open questions');
    expect(screen.getByText('No unclear expressions detected in this request.')).toBeInTheDocument();
    expect(screen.getByText('0 flagged')).toBeInTheDocument();

    // Long 250+ char clarification question renders completely and edits with multiline textarea
    const qDisplay = screen.getByLabelText('Clarification question 1');
    expect(qDisplay.textContent).toBe(longQuestion);

    fireEvent.click(screen.getByRole('button', { name: 'Edit question 1' }));
    const qTextarea = screen.getByLabelText('Clarification question 1');
    expect(qTextarea.tagName).toBe('TEXTAREA');
    const updatedLongQuestion = `${longQuestion} Confirm bilingual support if needed.`;
    fireEvent.change(qTextarea, { target: { value: updatedLongQuestion } });
    fireEvent.click(screen.getByRole('button', { name: /done editing/i }));

    fireEvent.click(screen.getByRole('button', { name: 'Copy question 1' }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(updatedLongQuestion);
    });

    // Deliverables checklist does not turn BUSINESS_CONTEXT ("Cafe") into a deliverable or leak into Functional Requirements field
    selectAnalysisTab('Deliverables');
    expect(screen.getByLabelText('Deliverable title 1')).toHaveValue('Mobile website');
    expect(screen.queryByLabelText('Deliverable title 2')).not.toBeInTheDocument();
    selectAnalysisTab('Requirements');
    expect(screen.getByLabelText('Requirement description 2')).toHaveValue('Cafe');
    selectAnalysisTab('Project brief');
    expect(screen.getByLabelText('7. Functional Requirements (Draft)')).toHaveValue('To be confirmed.');

    // Section navigation uses the review tabs and preserves the sticky header offset.
    selectAnalysisTab('Project brief');
    expect(scrollToSpy).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }));

    // Properties inspector can expand and collapse without interrupting tab navigation.
    fireEvent.click(screen.getByRole('button', { name: /expand properties panel/i }));
    expect(screen.getByRole('button', { name: /collapse properties panel/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /collapse properties panel/i }));
    expect(screen.getByRole('button', { name: /expand properties panel/i })).toBeInTheDocument();
  });
});
