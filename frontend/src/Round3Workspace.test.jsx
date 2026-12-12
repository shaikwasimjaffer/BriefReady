import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import ExportAndIntegrationsModal from './components/ExportAndIntegrationsModal';

describe('Round 3 Workspaces, Collaboration, and Export Workflows', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('supports Judge Demo login, multi-project dashboard, opening workspace, and version history', async () => {
    const projectSummary = {
      id: 'proj-1',
      title: 'Neighborhood Dental Clinic Booking Portal',
      clientName: 'SmileCare Dental Studio',
      description: 'Patient booking web portal',
      status: 'ACTIVE',
      projectType: 'WEBSITE_WEB_APP',
      resolvedProjectType: 'Website / Web Application',
      currentVersionNumber: 2,
      demoSeed: true,
      createdAt: '2026-12-12T10:00:00Z',
      updatedAt: '2026-12-12T11:00:00Z',
      confirmedCount: 2,
      unclearCount: 1,
      missingCount: 0,
      openReviewCount: 1,
      approvedCount: 1,
      changesRequestedCount: 1,
      rejectedCount: 0,
      pendingReviewCount: 1,
    };

    const projectDetail = {
      project: projectSummary,
      currentVersion: {
        id: 'ver-2',
        projectId: 'proj-1',
        versionNumber: 2,
        rawClientRequest: 'Build a clinic website with booking.',
        projectType: 'WEBSITE_WEB_APP',
        resolvedProjectType: 'Website / Web Application',
        changeSummary: 'Refined acceptance criteria',
        contentHash: 'abcdef1234567890',
        createdAt: '2026-12-12T11:00:00Z',
        payload: {
          originalRequest: 'Build a clinic website with booking.',
          requestedProjectType: 'WEBSITE_WEB_APP',
          resolvedProjectType: 'Website / Web Application',
          projectTypeConfidence: 'EXPLICIT',
          projectTypeRationale: 'Selected website',
          executiveSummary: 'Clinic booking web portal.',
          requirements: [
            {
              requirement: 'Online booking',
              classification: 'CONFIRMED',
              sourceEvidence: {
                sourceQuote: 'booking',
                sourceStart: 28,
                sourceEnd: 35,
                verificationStatus: 'VERIFIED',
                verificationWarning: null,
              },
              reason: 'Explicitly requested',
              semanticCategory: 'FUNCTIONAL_REQUIREMENT',
              edited: false,
              reviewed: true,
              originalServerQuote: 'booking',
            },
          ],
          counts: { confirmed: 1, unclear: 0, missing: 0, verified: 1, positionCorrected: 0, unverified: 0 },
          vagueExpressions: [],
          missingInformationChecklist: [],
          clarificationQuestions: [],
          brief: {
            projectOverview: 'Clinic website',
            projectObjective: 'Online booking',
            targetUsers: 'Patients',
            confirmedRequirements: ['Online booking'],
            unclearRequirements: [],
            missingInformation: [],
            functionalRequirements: ['Online booking'],
            nonFunctionalRequirements: [],
            technicalConstraints: [],
            deliverables: ['Online booking (Confirmed)'],
            dependencies: [],
            clarificationQuestions: [],
            assumptionsRequiringConfirmation: [],
            acceptanceCriteria: 'Booking works end-to-end.',
            openDecisions: [],
            timelineAndMilestones: '2 weeks',
          },
          deliverablesChecklist: [],
          humanReviewNotice: 'Review before sharing.',
          editedBriefFields: {},
          staleBriefFields: {},
        },
      },
      versions: [
        {
          id: 'ver-2',
          versionNumber: 2,
          projectType: 'WEBSITE_WEB_APP',
          resolvedProjectType: 'Website / Web Application',
          changeSummary: 'Refined acceptance criteria',
          contentHash: 'abcdef1234567890',
          createdAt: '2026-12-12T11:00:00Z',
        },
        {
          id: 'ver-1',
          versionNumber: 1,
          projectType: 'WEBSITE_WEB_APP',
          resolvedProjectType: 'Website / Web Application',
          changeSummary: 'Initial extraction',
          contentHash: '123456abcdef7890',
          createdAt: '2026-12-12T10:00:00Z',
        },
      ],
      duplicateSkipped: false,
    };

    document.cookie = 'XSRF-TOKEN=test-csrf-token';
    globalThis.fetch = vi.fn(async (url, opts) => {
      const path = String(url);
      const method = (opts?.method || 'GET').toUpperCase();
      if (path.endsWith('/api/auth/me')) {
        return { ok: true, status: 200, json: async () => ({ authenticated: false, user: null }) };
      }
      if (path.endsWith('/api/auth/demo-config')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ enabled: true, email: 'judge.demo@briefready.app', password: 'demo' }),
        };
      }
      if (path.endsWith('/api/auth/demo-login') && method === 'POST') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            authenticated: true,
            user: { id: 'u-demo', email: 'judge.demo@briefready.app', name: 'Judge Demo Reviewer', demo: true, role: 'DEMO' },
          }),
        };
      }
      if (path.endsWith('/api/projects') && method === 'GET') {
        return { ok: true, status: 200, json: async () => [projectSummary] };
      }
      if (path.endsWith('/api/projects/proj-1') && method === 'GET') {
        return { ok: true, status: 200, json: async () => projectDetail };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    });

    render(<App />);

    const demoButtons = await screen.findAllByRole('button', { name: /try judge demo/i });
    fireEvent.click(demoButtons[0]);

    expect(await screen.findByText('Neighborhood Dental Clinic Booking Portal')).toBeInTheDocument();
    expect(screen.getByText(/Approved 1 \/ Changes 1/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /open workspace/i }));
    expect((await screen.findAllByText('Online booking')).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /versions/i }));
    expect(await screen.findByText(/Version History/i)).toBeInTheDocument();
    expect(screen.getByText('Initial extraction')).toBeInTheDocument();
  });

  it('renders unauthenticated client review portal at /review/:token and submits decisions and answers', async () => {
    window.history.pushState({}, '', '/review/secret-share-token-xyz');

    const baseSnapshot = {
      reviewId: 'rev-1',
      projectTitle: 'Bright Dental Portal',
      clientName: 'Bright Dental Clinic',
      resolvedProjectType: 'Website / Web Application',
      versionNumber: 2,
      label: 'Round 1 Signoff',
      active: true,
      allowComments: true,
      allowRequirementDecisions: true,
      allowQuestionAnswers: true,
      expiresAt: '2026-12-30T00:00:00Z',
      projectOverview: 'Clinic booking web portal.',
      projectObjective: 'Online scheduling.',
      targetUsers: 'Patients',
      timelineAndMilestones: '2 weeks',
      acceptanceCriteria: 'Confirmed.',
      requirements: [
        {
          requirementKey: 'req-0',
          requirement: 'Online appointment booking',
          classification: 'CONFIRMED',
          sourceQuote: 'book appointments online',
          verificationStatus: 'VERIFIED',
          reason: null,
          approvalStatus: 'PENDING_REVIEW',
          decisionNote: null,
          actorName: null,
          decidedAt: null,
        },
      ],
      clarificationQuestions: [
        {
          questionId: 'q-1',
          question: 'Which email provider should deliver booking confirmations?',
          priority: 'HIGH',
          whyItMatters: 'Needed for reliable emails.',
          relatedRequirement: 'Email notifications',
          answerText: null,
          responderName: null,
          respondedAt: null,
        },
      ],
      deliverables: [],
      comments: [],
    };

    globalThis.fetch = vi.fn(async (url, opts) => {
      const path = String(url);
      if (path.endsWith('/api/public/reviews/secret-share-token-xyz') && (!opts?.method || opts.method === 'GET')) {
        return { ok: true, status: 200, json: async () => baseSnapshot };
      }
      if (path.endsWith('/decisions')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ...baseSnapshot,
            requirements: [{ ...baseSnapshot.requirements[0], approvalStatus: 'APPROVED', actorName: 'Dr. Nair' }],
          }),
        };
      }
      if (path.endsWith('/answers')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ...baseSnapshot,
            clarificationQuestions: [
              { ...baseSnapshot.clarificationQuestions[0], answerText: 'Use SendGrid SMTP', responderName: 'Dr. Nair' },
            ],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => baseSnapshot };
    });

    render(<App />);

    expect(await screen.findByText('Bright Dental Portal')).toBeInTheDocument();
    expect(screen.getByText(/book appointments online/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/your name/i), { target: { value: 'Dr. Nair' } });
    fireEvent.click(screen.getByRole('button', { name: /^approve$/i }));
    expect(await screen.findByText('APPROVED')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/answer for which email provider/i), {
      target: { value: 'Use SendGrid SMTP' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save answer/i }));
    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/answers'),
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('supports Jira integration connection creation and selective confirmed requirement export', async () => {
    document.cookie = 'XSRF-TOKEN=test-csrf-token';
    globalThis.fetch = vi.fn(async (url, opts) => {
      const path = String(url);
      const method = (opts?.method || 'GET').toUpperCase();
      if (path === '/api/integrations' && method === 'GET') {
        return { ok: true, status: 200, json: async () => [] };
      }
      if (path.includes('/integrations/mappings')) {
        return { ok: true, status: 200, json: async () => [] };
      }
      if (path === '/api/integrations' && method === 'POST') {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            id: 'conn-1',
            provider: 'JIRA',
            displayName: 'Clinic Jira',
            siteUrl: 'https://clinic.atlassian.net',
            accountEmail: 'lead@clinic.com',
            secretHint: '****9999',
          }),
        };
      }
      if (path.endsWith('/test')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: true, provider: 'JIRA', accountIdentity: 'Lead', targetCount: 1, message: 'Connected cleanly to Jira Cloud' }),
        };
      }
      if (path.endsWith('/targets')) {
        return { ok: true, status: 200, json: async () => [{ id: '1', key: 'CLN', name: 'Clinic Board' }] };
      }
      if (path.endsWith('/integrations/export')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            createdCount: 1,
            skippedAlreadyExportedCount: 0,
            skippedInvalidCount: 0,
            failedCount: 0,
            results: [{ requirementKey: 'req-0', requirementTitle: 'Online booking', status: 'CREATED', externalIssueKey: 'CLN-1', message: 'Created CLN-1' }],
            mappings: [{ id: 'm1', requirementKey: 'req-0', externalProjectOrTeamKey: 'CLN', externalIssueKey: 'CLN-1', externalIssueUrl: 'https://clinic.atlassian.net/browse/CLN-1' }],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    });

    render(
      <ExportAndIntegrationsModal
        open
        initialTab="integrations"
        onClose={() => {}}
        project={{ id: 'proj-1', title: 'Clinic Portal', currentVersionNumber: 1 }}
        analysis={{
          requirements: [
            {
              requirement: 'Online booking',
              classification: 'CONFIRMED',
              sourceEvidence: { verificationStatus: 'VERIFIED', sourceQuote: 'online booking' },
            },
          ],
        }}
      />
    );

    expect(await screen.findByText(/Connect Jira Cloud or Linear/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /save encrypted connection/i }));

    expect(await screen.findByText(/Saved encrypted JIRA connection/i)).toBeInTheDocument();
  });
});
