import { useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import ExportAndIntegrationsModal from './components/ExportAndIntegrationsModal';
import ProjectsDashboard from './components/ProjectsDashboard';
import ClientReviewDashboardView from './components/ClientReviewDashboardView';
import ClientReviewManagerModal from './components/ClientReviewManagerModal';
import PublicReviewPage from './components/PublicReviewPage';
import WorkspaceHeader from './components/WorkspaceHeader';
import GapsAndQuestionsSection from './components/GapsAndQuestionsSection';
import { apiRequest } from './api/httpClient';
import { saveProjectSnapshotToIndexedDb } from './utils/projectIndexedDb';

describe('Round 3 Workspaces, Collaboration, and Export Workflows', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('opens Judge Demo in the workspace, then supports projects, opening a project, and version history', async () => {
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
      if (path.endsWith('/api/auth/login') && method === 'POST') {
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

    const demoButton = await screen.findByRole('button', { name: /try judge demo/i });
    fireEvent.click(demoButton);

    const authDialog = await screen.findByRole('dialog', { name: /judge demo access/i });
    expect(within(authDialog).getByText('judge.demo@briefready.app')).toBeInTheDocument();
    expect(within(authDialog).getByText('demo', { exact: true })).toBeInTheDocument();
    expect(globalThis.fetch.mock.calls.some(([url]) => String(url).endsWith('/api/auth/login'))).toBe(false);
    expect(globalThis.fetch.mock.calls.some(([url]) => String(url).endsWith('/api/auth/demo-login'))).toBe(false);

    fireEvent.click(within(authDialog).getByRole('button', { name: /fill sign-in fields/i }));
    expect(within(authDialog).getByLabelText(/email address/i)).toHaveValue('judge.demo@briefready.app');
    expect(within(authDialog).getByLabelText(/^password/i)).toHaveValue('demo');
    fireEvent.submit(authDialog.querySelector('form'));

    // Credentials are only used after an explicit sign-in submit; the request workspace is the landing view.
    expect(await screen.findByRole('button', { name: /analyze request/i })).toBeInTheDocument();
    const loginCall = globalThis.fetch.mock.calls.find(([url]) => String(url).endsWith('/api/auth/login'));
    expect(loginCall).toBeDefined();
    expect(JSON.parse(loginCall[1].body)).toEqual({ email: 'judge.demo@briefready.app', password: 'demo' });
    const globalNavigation = screen.getByRole('navigation', { name: /workspace navigation/i });
    fireEvent.click(within(globalNavigation).getByRole('button', { name: /projects/i }));

    expect(await screen.findByText('Neighborhood Dental Clinic Booking Portal')).toBeInTheDocument();
    expect(screen.getByText(/Approved 1 \/ Changes 1/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /open workspace/i }));
    await screen.findByRole('tab', { name: /overview/i });
    fireEvent.click(screen.getByRole('tab', { name: /requirements/i }));
    expect((await screen.findAllByText('Online booking')).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByText('More', { exact: true }));
    fireEvent.click(screen.getByRole('button', { name: /version history/i }));
    const historyDialog = (await screen.findAllByRole('dialog', { name: /version history/i }))[0];
    expect(within(historyDialog).getByText(/Version History/i)).toBeInTheDocument();
    expect(within(historyDialog).getByText('Initial extraction')).toBeInTheDocument();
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

  it('prevents empty project renames and disables duplicate Save clicks while persisting', async () => {
    const onUpdateMeta = vi.fn().mockResolvedValue({});
    render(
      <ProjectsDashboard
        user={{ id: 'u1', name: 'Tester', demo: false }}
        projects={[
          {
            id: 'proj-99',
            title: 'Client Portal',
            clientName: 'Northstar',
            status: 'ACTIVE',
            resolvedProjectType: 'Website / Web Application',
            currentVersionNumber: 1,
            confirmedCount: 2,
            unclearCount: 0,
            missingCount: 0,
            updatedAt: '2026-12-13T10:00:00Z',
          },
        ]}
        isLoading={false}
        onOpenProject={() => {}}
        onCreateNewAnalysis={() => {}}
        onUpdateProjectMeta={onUpdateMeta}
        onDeleteProject={() => {}}
        onOpenReviewDashboard={() => {}}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /edit details for client portal/i }));
    const titleInput = screen.getByDisplayValue('Client Portal');
    fireEvent.change(titleInput, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: /save info/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/enter a project title before saving/i);
    expect(onUpdateMeta).not.toHaveBeenCalled();

    const onSaveProject = vi.fn();
    render(
      <WorkspaceHeader
        viewMode="workspace"
        analysis={{ resolvedProjectType: 'Website / Web Application' }}
        activeProject={{ id: 'proj-99', title: 'Client Portal', currentVersionNumber: 1 }}
        onSaveProject={onSaveProject}
        isSavingProject
      />
    );
    const savingBtn = screen.getByRole('button', { name: /saving/i });
    expect(savingBtn).toBeDisabled();
    fireEvent.click(savingBtn);
    expect(onSaveProject).not.toHaveBeenCalled();
  });

  it('uses explicit connection id when testing non-selected integration and enables editReviewed export + dashboard answers', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const path = typeof url === 'string' ? url : url.toString();
      if (path.endsWith('/api/auth/csrf')) {
        return { ok: true, status: 200, json: async () => ({ headerName: 'X-XSRF-TOKEN', token: 't1' }) };
      }
      if (path === '/api/integrations' && (!init.method || init.method === 'GET')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            { id: 'conn-1', provider: 'JIRA', displayName: 'Jira Team A', siteUrl: 'https://a.atlassian.net', secretHint: '****1111' },
            { id: 'conn-2', provider: 'LINEAR', displayName: 'Linear Team B', secretHint: '****2222' },
          ],
        };
      }
      if (path.endsWith('/api/projects/proj-1/integrations/mappings')) {
        return { ok: true, status: 200, json: async () => [] };
      }
      if (path === '/api/integrations/conn-2/test') {
        return { ok: true, status: 200, json: async () => ({ ok: true, provider: 'LINEAR', accountIdentity: 'Beta', targetCount: 1, message: 'Connected Linear Team B' }) };
      }
      if (path === '/api/integrations/conn-2/targets') {
        return { ok: true, status: 200, json: async () => [{ id: 't1', key: 'LIN-B', name: 'Beta Engineering' }] };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    });

    render(
      <ExportAndIntegrationsModal
        open
        initialTab="integrations"
        onClose={() => {}}
        project={{ id: 'proj-1', title: 'Portal', currentVersionNumber: 1 }}
        analysis={{
          requirements: [
            {
              requirement: 'Human reviewed confirmed spec',
              classification: 'CONFIRMED',
              editReviewed: true,
              sourceEvidence: { verificationStatus: 'UNVERIFIED' },
            },
          ],
        }}
      />
    );

    const reqCheckbox = await screen.findByRole('checkbox');
    expect(reqCheckbox).toBeEnabled();

    const testButtons = await screen.findAllByRole('button', { name: /test & load targets/i });
    expect(testButtons).toHaveLength(2);
    fireEvent.click(testButtons[1]);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/integrations/conn-2/test', expect.objectContaining({ method: 'POST' }));
    });
    expect(await screen.findByText(/Connected Linear Team B/i)).toBeInTheDocument();

    render(
      <ClientReviewDashboardView
        dashboard={{
          approvedCount: 1,
          changesRequestedCount: 0,
          rejectedCount: 0,
          pendingCount: 0,
          totalQuestionAnswers: 1,
          totalComments: 0,
          reviews: [
            {
              id: 'rev-1',
              projectId: 'proj-1',
              projectTitle: 'Portal',
              label: 'Round 1',
              versionNumber: 1,
              active: true,
              approvedCount: 1,
              changesRequestedCount: 0,
              rejectedCount: 0,
              pendingCount: 0,
            },
          ],
        }}
        isLoading={false}
        onRefresh={vi.fn()}
        onOpenProject={vi.fn()}
        onGetReviewDetail={vi.fn().mockResolvedValue({
          summary: { projectTitle: 'Portal', label: 'Round 1', versionNumber: 1 },
          requirements: [],
          questions: [{ questionId: 'q-1', question: 'Expected launch date?', answerText: 'Next month', responderName: 'Client' }],
          comments: [],
        })}
        onAddDeveloperComment={vi.fn()}
        onRevokeReview={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /inspect feedback/i }));
    expect(await screen.findByText(/Expected launch date\?/i)).toBeInTheDocument();
    expect(await screen.findByText(/Next month/i)).toBeInTheDocument();
  });

  it('retries idempotent GET once on transient 503 but never retries mutating POST', async () => {
    document.cookie = 'XSRF-TOKEN=test-csrf-token';
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({ message: 'Starting up' }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ status: 'UP' }) })
      .mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({ message: 'Provider busy' }) });
    globalThis.fetch = fetchMock;

    const health = await apiRequest('/api/health');
    expect(health.status).toBe('UP');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await expect(apiRequest('/api/analyze', { method: 'POST', body: { rawText: 'Build website' } })).rejects.toMatchObject({
      status: 503,
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('validates review link expiry bounds and rejects whitespace-only public review comments', async () => {
    const onCreateReview = vi.fn();
    render(
      <ClientReviewManagerModal
        open
        onClose={() => {}}
        project={{ id: 'proj-1', title: 'Portal', currentVersionNumber: 1 }}
        reviews={[]}
        onRefreshReviews={vi.fn()}
        onCreateReview={onCreateReview}
        onRevokeReview={vi.fn()}
        onGetReviewDetail={vi.fn()}
        onAddDeveloperComment={vi.fn()}
      />
    );

    const expiryInput = screen.getByRole('spinbutton');
    fireEvent.change(expiryInput, { target: { value: '0' } });
    fireEvent.submit(screen.getByRole('button', { name: /generate secret share link/i }).closest('form'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/between 1 and 365 days/i);
    expect(onCreateReview).not.toHaveBeenCalled();

    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        projectTitle: 'Portal',
        reviewLabel: 'Client Sign-off',
        versionNumber: 1,
        projectOverview: 'Overview',
        projectObjective: 'Objective',
        requirements: [],
        clarificationQuestions: [],
        comments: [],
        allowRequirementDecisions: true,
        allowQuestionAnswers: true,
        allowComments: true,
      }),
    }));

    render(<PublicReviewPage token="tok-1" onGoHome={() => {}} />);
    const nameInput = await screen.findByLabelText(/your name/i);
    fireEvent.change(nameInput, { target: { value: 'Client Owner' } });
    fireEvent.change(screen.getByPlaceholderText(/add a comment or question/i), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: /post comment/i }));
    expect(await screen.findByText(/enter a comment message before posting/i)).toBeInTheDocument();
  });

  it('rejects loudly when IndexedDB throws synchronous QuotaExceededError inside readwrite callback', async () => {
    const abortMock = vi.fn();
    const fakeStore = {
      get: () => {
        const req = {};
        setTimeout(() => req.onsuccess && req.onsuccess(), 0);
        return req;
      },
      put: () => {
        throw new DOMException('Simulated quota overflow', 'QuotaExceededError');
      },
    };
    const fakeTx = {
      objectStore: () => fakeStore,
      abort: abortMock,
    };
    const fakeDb = {
      objectStoreNames: { contains: () => true },
      transaction: () => fakeTx,
    };
    vi.stubGlobal('indexedDB', {
      open: () => {
        const req = {};
        setTimeout(() => {
          req.result = fakeDb;
          req.onsuccess && req.onsuccess();
        }, 0);
        return req;
      },
    });

    await expect(
      saveProjectSnapshotToIndexedDb('user:test', {
        project: { id: 'p-1', title: 'Test' },
        versions: [],
        currentVersion: null,
      })
    ).rejects.toThrow(/quota is full/i);
    expect(abortMock).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it('opens Judge Demo credentials in a visible access dialog without offering one-click login', async () => {
    globalThis.fetch = vi.fn(async (url) => {
      const path = String(url);
      if (path === '/api/auth/demo-config') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            enabled: true,
            email: 'judge.demo@briefready.app',
            password: 'DemoPassword!1',
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ authenticated: false }) };
    });

    render(<App />);
    const demoButton = await screen.findByRole('button', { name: /try judge demo/i });
    expect(demoButton).toBeInTheDocument();
    expect(screen.queryByText(/evaluating briefready\?/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/how briefready works/i)).not.toBeInTheDocument();
    expect(screen.queryByText('judge.demo@briefready.app')).not.toBeInTheDocument();
    fireEvent.click(demoButton);
    const dialog = await screen.findByRole('dialog', { name: /judge demo access/i });
    expect(within(dialog).getByText('judge.demo@briefready.app')).toBeInTheDocument();
    expect(within(dialog).getByText('DemoPassword!1')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /try judge demo/i })).not.toBeInTheDocument();
    expect(globalThis.fetch.mock.calls.some(([url]) => String(url).endsWith('/api/auth/demo-login'))).toBe(false);
  });

  it('shows filtered-empty recovery with Reset filters in ProjectsDashboard', () => {
    render(
      <ProjectsDashboard
        user={{ id: 'u1', name: 'Dev', demo: false }}
        projects={[
          {
            id: 'p-1',
            title: 'Clinic Booking Portal',
            status: 'ACTIVE',
            currentVersionNumber: 1,
            confirmedCount: 3,
            unclearCount: 1,
            missingCount: 0,
            updatedAt: '2026-12-13T10:00:00Z',
          },
        ]}
        isLoading={false}
        onOpenProject={vi.fn()}
        onCreateNewAnalysis={vi.fn()}
        onUpdateProjectMeta={vi.fn()}
        onDeleteProject={vi.fn()}
        onOpenReviewDashboard={vi.fn()}
      />
    );

    const searchInput = screen.getByLabelText(/search saved projects/i);
    fireEvent.change(searchInput, { target: { value: 'nonexistent-query' } });
    expect(screen.getByText(/no projects match your current search or filter/i)).toBeInTheDocument();
    expect(screen.queryByText(/no projects yet\./i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));
    expect(screen.getByText('Clinic Booking Portal')).toBeInTheDocument();
  });

  it('prevents closing inline clarification question editor with blank text', () => {
    function QuestionEditorHarness() {
      const [questions, setQuestions] = useState([
        {
          id: 'q-1',
          question: 'What is the clinic launch date?',
          priority: 'HIGH',
          whyItMatters: 'Sets delivery milestones.',
          impactDimensions: ['DELIVERY_TIMELINE'],
        },
      ]);
      return (
        <GapsAndQuestionsSection
          vagueExpressions={[]}
          missingChecklist={[]}
          clarificationQuestions={questions}
          selectedQuestionIndex={null}
          onSelectQuestion={vi.fn()}
          onInspectQuestion={vi.fn()}
          onUpdateQuestion={(idx, text) =>
            setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, question: text, userEdited: true } : q)))
          }
          onRemoveQuestion={vi.fn()}
        />
      );
    }
    render(<QuestionEditorHarness />);

    fireEvent.click(screen.getByRole('button', { name: /edit question 1/i }));
    const editor = screen.getByRole('textbox', { name: /clarification question 1/i });
    fireEvent.change(editor, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: /done editing/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/enter a clarification question or click remove/i);
  });

  it('disables issue export and shows eligibility warning when no requirements are CONFIRMED and verified', async () => {
    globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => [] }));
    render(
      <ExportAndIntegrationsModal
        open
        initialTab="integrations"
        onClose={vi.fn()}
        project={{ id: 'proj-9', title: 'Draft Spec', currentVersionNumber: 1 }}
        analysis={{
          requirements: [
            {
              requirement: 'Modern feel',
              classification: 'UNCLEAR',
              sourceEvidence: { verificationStatus: 'UNVERIFIED' },
            },
          ],
        }}
        onRequireSaveProject={vi.fn()}
      />
    );

    expect(await screen.findByText(/no verified or human-reviewed confirmed requirements/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /export selected confirmed requirements/i })).toBeDisabled();
  });

  it('prevents duplicate revoke clicks in ClientReviewManagerModal while request is in flight', async () => {
    let resolveRevoke;
    const onRevokeReview = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveRevoke = resolve;
        })
    );
    render(
      <ClientReviewManagerModal
        open
        onClose={vi.fn()}
        project={{ id: 'p-1', title: 'Portal', currentVersionNumber: 1 }}
        reviews={[
          {
            id: 'rev-1',
            label: 'Client Signoff',
            versionNumber: 1,
            active: true,
            createdAt: '2026-12-13T10:00:00Z',
            expiresAt: '2026-12-27T10:00:00Z',
            approvedCount: 0,
            changesRequestedCount: 0,
            rejectedCount: 0,
            pendingCount: 2,
            answeredQuestionsCount: 0,
            commentCount: 0,
          },
        ]}
        onRefreshReviews={vi.fn()}
        onCreateReview={vi.fn()}
        onRevokeReview={onRevokeReview}
        onGetReviewDetail={vi.fn()}
        onAddDeveloperComment={vi.fn()}
      />
    );

    const revokeBtn = screen.getByRole('button', { name: /revoke/i });
    fireEvent.click(revokeBtn);
    expect(screen.getByRole('button', { name: /revoking/i })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /revoking/i }));
    expect(onRevokeReview).toHaveBeenCalledTimes(1);
    resolveRevoke();
    await waitFor(() => expect(screen.getByRole('button', { name: /revoke/i })).not.toBeDisabled());
  });
});
