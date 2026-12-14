import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import {
  analyzeRequest,
  MAX_REQUEST_LENGTH,
  SAMPLE_CLIENT_REQUEST,
} from './api/analysisClient';
import {
  addDeveloperReviewComment,
  createProjectReview,
  getDeveloperReviewDetail,
  getReviewDashboard,
  listProjectReviews,
  revokeClientReview,
} from './api/collaborationClient';
import {
  compareProjectVersions,
  createProject,
  deleteProject,
  getAuthMe,
  getDemoConfig,
  getProjectDetail,
  getProjectVersion,
  hydrateWorkspaceFromVersion,
  listProjects,
  loginAccount,
  logoutAccount,
  registerAccount,
  resetDemoWorkspace,
  restoreProjectVersion,
  saveProjectVersion,
  serializeWorkspaceToVersionPayload,
  setWorkspaceUserScope,
  updateProjectMeta,
  warmBackend,
} from './api/workspaceClient';
import AuthModal from './components/AuthModal';
import ClientReviewDashboardView from './components/ClientReviewDashboardView';
import ClientReviewManagerModal from './components/ClientReviewManagerModal';
import ConfirmDialog from './components/ConfirmDialog';
import CopyActionsBar from './components/CopyActionsBar';
import DeliverablesSection from './components/DeliverablesSection';
import EditableBriefSection from './components/EditableBriefSection';
import ExecutiveSummaryPanel from './components/ExecutiveSummaryPanel';
import ExportAndIntegrationsModal from './components/ExportAndIntegrationsModal';
import GapsAndQuestionsSection from './components/GapsAndQuestionsSection';
import ProjectsDashboard from './components/ProjectsDashboard';
import PropertiesPanel from './components/PropertiesPanel';
import PublicReviewPage from './components/PublicReviewPage';
import RequestForm from './components/RequestForm';
import RequirementsSection from './components/RequirementsSection';
import SaveProjectModal from './components/SaveProjectModal';
import Sidebar from './components/Sidebar';
import VersionHistoryDrawer from './components/VersionHistoryDrawer';
import WorkspaceHeader from './components/WorkspaceHeader';
import {
  applySynchronisedBrief,
  computeDerivedBriefFields,
  normalizeAnalysisState,
  recalculateCounts,
  syncDeliverablesFromRequirements,
} from './utils/stateSync';

function extractReviewToken(pathname) {
  if (!pathname) return null;
  const match = pathname.match(/^\/review\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function writeTabProjectId(projectId) {
  if (typeof window === 'undefined') return;
  try {
    if (projectId) {
      window.sessionStorage.setItem('briefready_active_project_id', projectId);
    } else {
      window.sessionStorage.removeItem('briefready_active_project_id');
    }
  } catch {
    // Ignore private-mode sessionStorage restrictions
  }
}

const ANALYSIS_TABS = [
  ['overview', 'Overview'],
  ['requirements', 'Requirements'],
  ['questions', 'Open questions'],
  ['deliverables', 'Deliverables'],
  ['brief', 'Project brief'],
  ['update', 'Add client update'],
];

export default function App() {
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );

  const [rawText, setRawText] = useState('');
  const [projectType, setProjectType] = useState('AUTO_DETECT');
  const [isLoading, setIsLoading] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [apiError, setApiError] = useState('');
  const [originalAnalysis, setOriginalAnalysis] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [editedBriefFields, setEditedBriefFields] = useState({});
  const [staleBriefFields, setStaleBriefFields] = useState({});

  const [analysisTab, setAnalysisTab] = useState('overview');
  const [selectedItem, setSelectedItem] = useState(null);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  // Round 3 Workspace, Auth, Collaboration & Export states
  const [user, setUser] = useState(null);
  const [demoConfig, setDemoConfig] = useState(null);
  const [viewMode, setViewMode] = useState('workspace');
  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [activeProject, setActiveProject] = useState(null);
  const [projectVersions, setProjectVersions] = useState([]);
  const [projectReviews, setProjectReviews] = useState([]);
  const [reviewDashboard, setReviewDashboard] = useState(null);
  const [reviewDashboardLoading, setReviewDashboardLoading] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authContextMessage, setAuthContextMessage] = useState('');
  const [showDemoCredentials, setShowDemoCredentials] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [reviewsModalOpen, setReviewsModalOpen] = useState(false);
  const [exportModalState, setExportModalState] = useState({ open: false, tab: 'documents' });
  const [workspaceNotice, setWorkspaceNotice] = useState('');
  const [workspaceError, setWorkspaceError] = useState('');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSavingProject, setIsSavingProject] = useState(false);

  const tabIdRef = useRef(null);
  const getTabId = useCallback(() => {
    if (!tabIdRef.current) {
      tabIdRef.current =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `tab-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }
    return tabIdRef.current;
  }, []);
  const activeProjectIdRef = useRef(null);
  const pendingActionRef = useRef(null);
  const openProjectSeqRef = useRef(0);
  const selectVersionSeqRef = useRef(0);
  const actionBusyRef = useRef({
    submit: false,
    save: false,
    logout: false,
    restore: false,
  });

  const navigatePath = useCallback((nextPath) => {
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setPathname(nextPath);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handlePop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const refreshProjectsList = useCallback(async () => {
    setProjectsLoading(true);
    try {
      const list = await listProjects();
      setProjects(Array.isArray(list) ? list : []);
    } catch {
      // Keep UI usable cleanly on transient errors
    } finally {
      setProjectsLoading(false);
    }
  }, []);

  const refreshReviewDashboard = useCallback(async () => {
    setReviewDashboardLoading(true);
    try {
      const data = await getReviewDashboard();
      setReviewDashboard(data);
    } catch {
      // ignore cleanly
    } finally {
      setReviewDashboardLoading(false);
    }
  }, []);

  const refreshProjectReviews = useCallback(async (projectId) => {
    if (!projectId) return;
    try {
      const list = await listProjectReviews(projectId);
      setProjectReviews(Array.isArray(list) ? list : []);
    } catch {
      // ignore cleanly
    }
  }, []);

  const applyProjectDetail = useCallback((detail) => {
    if (!detail?.currentVersion) return;
    const hydrated = hydrateWorkspaceFromVersion(detail.currentVersion);
    if (!hydrated) return;
    const { originalAnalysis: snapshot, currentAnalysis } = normalizeAnalysisState(hydrated.analysis);
    setOriginalAnalysis(snapshot);
    setAnalysis({
      ...hydrated.analysis,
      requirements: hydrated.analysis.requirements.map((req, idx) => ({
        ...currentAnalysis.requirements[idx],
        ...req,
        originalRequirement: snapshot.requirements[idx]?.requirement ?? req.requirement,
        originalClassification: snapshot.requirements[idx]?.classification ?? req.classification,
      })),
    });
    setEditedBriefFields(hydrated.editedBriefFields);
    setStaleBriefFields(hydrated.staleBriefFields);
    setRawText(detail.currentVersion.rawClientRequest || '');
    setProjectType(detail.currentVersion.projectType || 'AUTO_DETECT');
    setActiveProject(detail.project);
    activeProjectIdRef.current = detail.project?.id || null;
    setProjectVersions(detail.versions || []);
    setHasUnsavedChanges(false);
    setWorkspaceError('');
    setSelectedItem(null);
    setAnalysisTab('overview');
    setViewMode('workspace');
    writeTabProjectId(detail.project?.id || null);
  }, []);

  const broadcastWorkspaceMutation = useCallback((projectId, projectTitle = '') => {
    if (typeof window === 'undefined') return;
    const payload = {
      type: 'WORKSPACE_MUTATED',
      projectId: projectId || null,
      projectTitle,
      sourceTabId: getTabId(),
      ts: Date.now(),
    };
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('briefready_workspace_sync');
        ch.postMessage(payload);
        ch.close();
      }
    } catch {
      // Ignore BroadcastChannel unavailability
    }
    try {
      window.localStorage.setItem('briefready_workspace_sync_evt', JSON.stringify(payload));
    } catch {
      // Ignore localStorage unavailability
    }
  }, [getTabId]);

  useEffect(() => {
    activeProjectIdRef.current = activeProject?.id || null;
  }, [activeProject]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleBeforeUnload = (event) => {
      if (analysis && hasUnsavedChanges) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [analysis, hasUnsavedChanges]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const myTabId = getTabId();
    const handleCrossTab = (payload) => {
      if (!payload || payload.sourceTabId === myTabId) return;
      refreshProjectsList();
      if (payload.projectId && activeProjectIdRef.current === payload.projectId) {
        const label = payload.projectTitle ? `"${payload.projectTitle}"` : 'this project';
        setWorkspaceNotice(
          `Another browser tab updated ${label}. Re-open the latest version from Projects before saving over newer edits.`
        );
      }
    };
    let channel = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel('briefready_workspace_sync');
        channel.onmessage = (event) => handleCrossTab(event.data);
      }
    } catch {
      channel = null;
    }
    const handleStorage = (event) => {
      if (event.key !== 'briefready_workspace_sync_evt' || !event.newValue) return;
      try {
        handleCrossTab(JSON.parse(event.newValue));
      } catch {
        // ignore malformed storage payload
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      try {
        channel?.close();
      } catch {
        // ignore
      }
    };
  }, [getTabId, refreshProjectsList]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleUnauthorized = () => {
      setWorkspaceUserScope(null);
      setUser(null);
      setSaveModalOpen(false);
      setShowDemoCredentials(false);
      setAuthContextMessage(
        'Your server session expired (for example, after a backend restart). Sign in with your account or open Try Judge Demo to view the judge credentials. Your workspace edits remain safe.'
      );
      setAuthModalOpen(true);
    };
    window.addEventListener('briefready:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('briefready:unauthorized', handleUnauthorized);
  }, []);

  useEffect(() => {
    let active = true;
    const initSession = async () => {
      try {
        const [meRes, demoRes] = await Promise.allSettled([getAuthMe(), getDemoConfig()]);
        if (!active) return;
        if (demoRes.status === 'fulfilled' && demoRes.value) {
          setDemoConfig(demoRes.value);
        }
        if (meRes.status === 'fulfilled' && meRes.value?.authenticated && meRes.value.user) {
          setWorkspaceUserScope(meRes.value.user);
          setUser(meRes.value.user);
          refreshProjectsList();
          if (typeof window !== 'undefined') {
            let tabProjectId = null;
            try {
              tabProjectId = window.sessionStorage.getItem('briefready_active_project_id');
            } catch {
              tabProjectId = null;
            }
            if (tabProjectId) {
              try {
                const detail = await getProjectDetail(tabProjectId);
                if (active && detail?.currentVersion) {
                  applyProjectDetail(detail);
                }
              } catch {
                try {
                  window.sessionStorage.removeItem('briefready_active_project_id');
                } catch {
                  // ignore cleanly
                }
              }
            }
          }
        }
      } catch {
        // Non-blocking init preserves Round 2 anonymous workspace cleanly
      }
    };
    initSession();
    return () => {
      active = false;
    };
  }, [refreshProjectsList, applyProjectDetail]);

  const counts = useMemo(
    () => (analysis ? recalculateCounts(analysis.requirements) : null),
    [analysis]
  );

  const highlightedSpan = useMemo(() => {
    if (
      selectedItem?.type === 'requirement' &&
      analysis?.requirements?.[selectedItem.index]?.sourceEvidence
    ) {
      return analysis.requirements[selectedItem.index].sourceEvidence;
    }
    return null;
  }, [analysis, selectedItem]);

  const showNotice = (msg, duration = 4500) => {
    setWorkspaceNotice(msg);
    setTimeout(() => {
      setWorkspaceNotice((prev) => (prev === msg ? '' : prev));
    }, duration);
  };

  const handleAuthenticated = async (authUser, customNotice) => {
    setWorkspaceUserScope(authUser);
    setUser(authUser);
    await refreshProjectsList();
    if (customNotice) showNotice(customNotice);
    const pending = pendingActionRef.current;
    pendingActionRef.current = null;
    if (pending) {
      pending(authUser);
    }
  };

  const handleLogin = async (creds) => {
    const res = await loginAccount(creds);
    await handleAuthenticated(res.user, `Signed in as ${res.user.name}.`);
  };

  const handleRegister = async (data) => {
    const res = await registerAccount(data);
    await handleAuthenticated(res.user, `Account created for ${res.user.name}.`);
  };

  const handleShowJudgeDemoCredentials = () => {
    pendingActionRef.current = null;
    setAuthContextMessage('');
    setShowDemoCredentials(true);
    setAuthModalOpen(true);
    void warmBackend().catch(() => {});
  };

  const handleLogout = async () => {
    if (actionBusyRef.current.logout) return;
    actionBusyRef.current.logout = true;
    try {
      await logoutAccount();
      writeTabProjectId(null);
      setWorkspaceUserScope(null);
      setUser(null);
      setProjects([]);
      setActiveProject(null);
      activeProjectIdRef.current = null;
      setProjectVersions([]);
      setProjectReviews([]);
      setReviewDashboard(null);
      setHasUnsavedChanges(false);
      setWorkspaceError('');
      setViewMode('workspace');
      showNotice('Signed out cleanly.', 2000);
    } finally {
      actionBusyRef.current.logout = false;
    }
  };

  const handleResetDemoWorkspace = () => {
    setConfirmState({
      title: 'Reset Judge Demo Workspace?',
      message: 'This restores the pre-seeded Dental Clinic and Cafe showcase projects for the Judge Demo user.',
      confirmLabel: 'Reset Demo Data',
      tone: 'warning',
      onConfirm: async () => {
        setConfirmState(null);
        setWorkspaceError('');
        try {
          await resetDemoWorkspace();
          writeTabProjectId(null);
          setActiveProject(null);
          activeProjectIdRef.current = null;
          setProjectVersions([]);
          setHasUnsavedChanges(false);
          await refreshProjectsList();
          broadcastWorkspaceMutation(null, 'Judge Demo');
          showNotice('Judge Demo workspace reset to clean showcase state.');
        } catch (err) {
          setWorkspaceError(err?.message || 'Failed to reset Judge Demo workspace.');
        }
      },
    });
  };

  const requireAuthThen = (message, callback) => {
    if (user) {
      callback(user);
      return;
    }
    pendingActionRef.current = callback;
    setAuthContextMessage(message);
    setShowDemoCredentials(false);
    setAuthModalOpen(true);
  };

  const handleSelectView = (nextView) => {
    if (nextView === 'workspace') {
      setViewMode('workspace');
      return;
    }
    if (nextView === 'projects') {
      requireAuthThen('Sign in to open your saved browser workspaces and versions. Judges can view demo credentials in this dialog.', () => {
        setViewMode('projects');
        refreshProjectsList();
      });
      return;
    }
    if (nextView === 'reviews') {
      requireAuthThen('Sign in to inspect client approvals and comments. Judges can view demo credentials in this dialog.', () => {
        setViewMode('reviews');
        refreshReviewDashboard();
      });
    }
  };

  const handleOpenProject = async (projectId) => {
    const seq = ++openProjectSeqRef.current;
    setWorkspaceError('');
    try {
      const detail = await getProjectDetail(projectId);
      if (seq !== openProjectSeqRef.current) return;
      applyProjectDetail(detail);
      showNotice(`Loaded ${detail.project.title} (v${detail.project.currentVersionNumber}).`);
    } catch (err) {
      if (seq !== openProjectSeqRef.current) return;
      const msg = err?.message || 'Could not open saved project.';
      setApiError(msg);
      setWorkspaceError(msg);
    }
  };

  const handleSaveProjectTrigger = () => {
    if (!analysis) return;
    requireAuthThen(
      'Sign in to save this analysis into your browser workspace. Judges can view demo credentials in this dialog; your unsaved edits remain ready.',
      () => setSaveModalOpen(true)
    );
  };

  const handleSaveProjectSubmit = async ({ title, clientName, description, projectType: pt, changeSummary }) => {
    if (actionBusyRef.current.save) return;
    actionBusyRef.current.save = true;
    setWorkspaceError('');
    setIsSavingProject(true);
    try {
      const payload = serializeWorkspaceToVersionPayload(analysis, editedBriefFields, staleBriefFields);
      if (activeProject) {
        const detail = await saveProjectVersion(activeProject.id, { payload, changeSummary });
        applyProjectDetail(detail);
        await refreshProjectsList();
        broadcastWorkspaceMutation(detail.project.id, detail.project.title);
        if (detail.duplicateSkipped) {
          showNotice(`No workspace changes detected — kept current version v${detail.project.currentVersionNumber} in this browser.`);
        } else {
          showNotice(`Saved version v${detail.project.currentVersionNumber} in this browser.`);
        }
        return;
      }

      const detail = await createProject({
        title,
        clientName,
        description,
        projectType: pt,
        initialPayload: payload,
        changeSummary,
      });
      applyProjectDetail(detail);
      await refreshProjectsList();
      broadcastWorkspaceMutation(detail.project.id, detail.project.title);
      showNotice(`Project "${detail.project.title}" (v1) saved in this browser.`);
    } finally {
      actionBusyRef.current.save = false;
      setIsSavingProject(false);
    }
  };

  const handleSelectVersion = async (projectId, versionNumber) => {
    const seq = ++selectVersionSeqRef.current;
    try {
      const verDetail = await getProjectVersion(projectId, versionNumber);
      if (seq !== selectVersionSeqRef.current) return;
      const hydrated = hydrateWorkspaceFromVersion(verDetail);
      if (!hydrated) return;
      const { originalAnalysis: snapshot, currentAnalysis } = normalizeAnalysisState(hydrated.analysis);
      setOriginalAnalysis(snapshot);
      setAnalysis({ ...currentAnalysis, ...hydrated.analysis });
      setEditedBriefFields(hydrated.editedBriefFields);
      setStaleBriefFields(hydrated.staleBriefFields);
      setRawText(verDetail.rawClientRequest || '');
      setVersionsOpen(false);
      setViewMode('workspace');
      showNotice(`Viewing snapshot v${versionNumber} (${verDetail.changeSummary}). Save edits to create a new version.`);
    } catch (err) {
      if (seq !== selectVersionSeqRef.current) return;
      setApiError(err?.message || `Could not load snapshot v${versionNumber}.`);
    }
  };

  const handleRestoreVersion = async (projectId, versionNumber) => {
    if (actionBusyRef.current.restore) return;
    actionBusyRef.current.restore = true;
    setWorkspaceError('');
    try {
      const detail = await restoreProjectVersion(projectId, versionNumber);
      applyProjectDetail(detail);
      await refreshProjectsList();
      broadcastWorkspaceMutation(detail.project.id, detail.project.title);
      setVersionsOpen(false);
      showNotice(`Restored v${versionNumber} as new current version v${detail.project.currentVersionNumber}.`);
    } catch (err) {
      setWorkspaceError(err?.message || `Failed to restore version v${versionNumber}.`);
      throw err;
    } finally {
      actionBusyRef.current.restore = false;
    }
  };

  const handleUpdateProjectMeta = async (projectId, meta) => {
    setWorkspaceError('');
    const updated = await updateProjectMeta(projectId, meta);
    await refreshProjectsList();
    if (activeProject?.id === projectId) {
      setActiveProject(updated);
    }
    broadcastWorkspaceMutation(updated.id, updated.title);
    showNotice(`Updated project metadata for "${updated.title}".`);
  };

  const handleDeleteProject = (project) => {
    setConfirmState({
      title: `Delete "${project.title}"?`,
      message: 'Its saved versions, client review links, and export mappings will also be removed from this browser.',
      confirmLabel: 'Delete Project',
      tone: 'danger',
      onConfirm: async () => {
        setWorkspaceError('');
        try {
          await deleteProject(project.id);
          setConfirmState(null);
          if (activeProject?.id === project.id) {
            setActiveProject(null);
            activeProjectIdRef.current = null;
            setProjectVersions([]);
          }
          await refreshProjectsList();
          broadcastWorkspaceMutation(project.id, project.title);
          showNotice(`Deleted "${project.title}".`);
        } catch (err) {
          setConfirmState(null);
          setWorkspaceError(err?.message || `Failed to delete "${project.title}".`);
        }
      },
    });
  };

  const handleOpenExport = (tab = 'documents') => {
    requireAuthThen(
      'Sign in to export PDF/DOCX files or configure Jira/Linear integrations. Judges can view demo credentials in this dialog.',
      () => setExportModalState({ open: true, tab })
    );
  };

  const synchroniseState = (nextRequirements, nextQuestions, nextDeliverables, baseEditedFields = editedBriefFields) => {
    if (!analysis) return;
    const derived = computeDerivedBriefFields({
      requirements: nextRequirements,
      missingChecklist: analysis.missingInformationChecklist,
      clarificationQuestions: nextQuestions,
      deliverablesChecklist: nextDeliverables,
      originalBrief: originalAnalysis?.brief || analysis.brief,
    });
    const { brief: nextBrief, staleBriefFields: nextStale } = applySynchronisedBrief(
      analysis.brief,
      derived,
      baseEditedFields,
      staleBriefFields
    );
    setStaleBriefFields(nextStale);
    setHasUnsavedChanges(true);
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            requirements: nextRequirements,
            clarificationQuestions: nextQuestions,
            deliverablesChecklist: nextDeliverables,
            brief: nextBrief,
          }
        : prev
    );
  };

  const handleSubmit = async (overrideText) => {
    if (actionBusyRef.current.submit) return;
    const textToAnalyze = typeof overrideText === 'string' ? overrideText : rawText;
    if (typeof overrideText === 'string') {
      setRawText(overrideText);
    }
    setValidationError('');
    setApiError('');

    if (!textToAnalyze || !textToAnalyze.trim()) {
      setValidationError('Please enter a client request before running analysis.');
      return;
    }
    if (textToAnalyze.length > MAX_REQUEST_LENGTH) {
      setValidationError(`Request text must not exceed ${MAX_REQUEST_LENGTH.toLocaleString()} characters.`);
      return;
    }

    actionBusyRef.current.submit = true;
    writeTabProjectId(null);
    setOriginalAnalysis(null);
    setAnalysis(null);
    setActiveProject(null);
    setProjectVersions([]);
    setEditedBriefFields({});
    setStaleBriefFields({});
    setSelectedItem(null);
    setAnalysisTab('overview');
    setIsLoading(true);
    try {
      const result = await analyzeRequest({ rawText: textToAnalyze, projectType });
      const { originalAnalysis: snapshot, currentAnalysis } = normalizeAnalysisState(result);
      setOriginalAnalysis(snapshot);
      setAnalysis(currentAnalysis);
    } catch (error) {
      setApiError(error?.message || 'An unexpected error occurred during analysis.');
    } finally {
      actionBusyRef.current.submit = false;
      setIsLoading(false);
    }
  };

  const performClear = () => {
    setRawText('');
    setProjectType('AUTO_DETECT');
    setValidationError('');
    setApiError('');
  };

  const handleClear = () => {
    if (rawText.trim()) {
      setConfirmState({
        title: 'Clear entered request text?',
        message: 'All text currently in the Original Client Message field will be removed.',
        confirmLabel: 'Clear request',
        tone: 'warning',
        onConfirm: () => {
          setConfirmState(null);
          performClear();
        },
      });
      return;
    }
    performClear();
  };

  const performReset = () => {
    setOriginalAnalysis(null);
    setAnalysis(null);
    setActiveProject(null);
    setProjectVersions([]);
    setEditedBriefFields({});
    setStaleBriefFields({});
    setSelectedItem(null);
    setAnalysisTab('overview');
    setIsInspectorOpen(false);
    setRawText('');
    setProjectType('AUTO_DETECT');
    setValidationError('');
    setApiError('');
    setWorkspaceError('');
    setHasUnsavedChanges(false);
    writeTabProjectId(null);
    setViewMode('workspace');
    if (typeof document !== 'undefined') {
      document.getElementById('client-request-textarea')?.focus();
    }
  };

  const handleReset = () => {
    if (analysis || rawText.trim()) {
      setConfirmState({
        title: 'Start a new analysis?',
        message: 'This clears the active editor state. Saved project versions remain safe in My Projects.',
        confirmLabel: 'Start new analysis',
        tone: 'danger',
        onConfirm: () => {
          setConfirmState(null);
          performReset();
        },
      });
      return;
    }
    performReset();
  };

  const performLoadSample = () => {
    setRawText(SAMPLE_CLIENT_REQUEST);
    setValidationError('');
    setApiError('');
  };

  const handleLoadSample = () => {
    if (rawText.trim() && rawText !== SAMPLE_CLIENT_REQUEST) {
      setConfirmState({
        title: 'Replace current request with sample text?',
        message: 'Your current client request text will be overwritten by the sample request.',
        confirmLabel: 'Load sample',
        tone: 'warning',
        onConfirm: () => {
          setConfirmState(null);
          performLoadSample();
        },
      });
      return;
    }
    performLoadSample();
  };

  const handleSelectItem = (type, index, openDrawer = false) => {
    setSelectedItem({ type, index });
    if (type === 'requirement') setAnalysisTab('requirements');
    if (type === 'question') setAnalysisTab('questions');
    if (type === 'deliverable') setAnalysisTab('deliverables');
    if (openDrawer && typeof window !== 'undefined') {
      setIsInspectorOpen(false);
      setAnalysisTab('overview');
      window.setTimeout(() => {
        const message = document.getElementById('original-client-message');
        if (!message) return;
        message.open = true;
        const header = document.querySelector('header');
        const offset = (header?.getBoundingClientRect().height || 56) + 20;
        window.scrollTo({ top: Math.max(0, message.getBoundingClientRect().top + window.scrollY - offset), behavior: 'smooth' });
      }, 0);
    }
  };

  const handleUpdateRequirement = (index, newText) => {
    if (!analysis) return;
    const nextRequirements = analysis.requirements.map((item, i) => {
      if (i !== index) return item;
      const textChanged = newText !== item.originalRequirement;
      return {
        ...item,
        requirement: newText,
        userEditedText: textChanged,
        userEdited: textChanged || item.userReclassified,
        editReviewed: false,
      };
    });
    const nextDeliverables = syncDeliverablesFromRequirements(analysis.deliverablesChecklist, nextRequirements);
    synchroniseState(nextRequirements, analysis.clarificationQuestions, nextDeliverables);
  };

  const handleReclassifyRequirement = (index, newClassification) => {
    if (!analysis) return;
    const nextRequirements = analysis.requirements.map((item, i) => {
      if (i !== index) return item;
      const reclassified = newClassification !== (item.originalClassification || item.classification);
      return {
        ...item,
        originalClassification: item.originalClassification || item.classification,
        classification: newClassification,
        userReclassified: reclassified,
        userEdited: item.userEditedText || reclassified,
        editReviewed: false,
      };
    });
    const nextDeliverables = syncDeliverablesFromRequirements(analysis.deliverablesChecklist, nextRequirements);
    synchroniseState(nextRequirements, analysis.clarificationQuestions, nextDeliverables);
  };

  const handleToggleEditReviewed = (index) => {
    if (!analysis) return;
    const nextRequirements = analysis.requirements.map((item, i) =>
      i === index ? { ...item, editReviewed: !item.editReviewed } : item
    );
    synchroniseState(nextRequirements, analysis.clarificationQuestions, analysis.deliverablesChecklist);
  };

  const handleRemoveRequirement = (index) => {
    if (!analysis) return;
    if (selectedItem?.type === 'requirement') {
      if (selectedItem.index === index) setSelectedItem(null);
      else if (selectedItem.index > index) setSelectedItem({ type: 'requirement', index: selectedItem.index - 1 });
    }
    const nextRequirements = analysis.requirements.filter((_, i) => i !== index);
    const nextDeliverables = syncDeliverablesFromRequirements(analysis.deliverablesChecklist, nextRequirements);
    synchroniseState(nextRequirements, analysis.clarificationQuestions, nextDeliverables);
  };

  const handleUpdateQuestion = (index, newQuestion) => {
    if (!analysis) return;
    const nextQuestions = analysis.clarificationQuestions.map((q, i) =>
      i === index ? { ...q, question: newQuestion, userEdited: true } : q
    );
    synchroniseState(analysis.requirements, nextQuestions, analysis.deliverablesChecklist);
  };

  const handleRemoveQuestion = (index) => {
    if (!analysis) return;
    if (selectedItem?.type === 'question') {
      if (selectedItem.index === index) setSelectedItem(null);
      else if (selectedItem.index > index) setSelectedItem({ type: 'question', index: selectedItem.index - 1 });
    }
    const nextQuestions = analysis.clarificationQuestions.filter((_, i) => i !== index);
    synchroniseState(analysis.requirements, nextQuestions, analysis.deliverablesChecklist);
  };

  const handleUpdateBrief = (fieldName, updatedBrief) => {
    setEditedBriefFields((prev) => ({ ...prev, [fieldName]: true }));
    setStaleBriefFields((prev) => {
      if (!prev[fieldName]) return prev;
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
    setHasUnsavedChanges(true);
    setAnalysis((prev) => (prev ? { ...prev, brief: updatedBrief } : prev));
  };

  const handleSyncBriefField = (fieldName) => {
    if (!analysis) return;
    const derived = computeDerivedBriefFields({
      requirements: analysis.requirements,
      missingChecklist: analysis.missingInformationChecklist,
      clarificationQuestions: analysis.clarificationQuestions,
      deliverablesChecklist: analysis.deliverablesChecklist,
      originalBrief: originalAnalysis?.brief || analysis.brief,
    });
    if (!(fieldName in derived)) return;
    setEditedBriefFields((prev) => {
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
    setStaleBriefFields((prev) => {
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
    setAnalysis((prev) => (prev ? { ...prev, brief: { ...prev.brief, [fieldName]: derived[fieldName] } } : prev));
  };

  const handleSyncAllStaleBriefFields = () => {
    if (!analysis) return;
    const derived = computeDerivedBriefFields({
      requirements: analysis.requirements,
      missingChecklist: analysis.missingInformationChecklist,
      clarificationQuestions: analysis.clarificationQuestions,
      deliverablesChecklist: analysis.deliverablesChecklist,
      originalBrief: originalAnalysis?.brief || analysis.brief,
    });
    const staleKeys = Object.keys(staleBriefFields).filter((k) => staleBriefFields[k]);
    const nextBrief = { ...analysis.brief };
    const nextEdited = { ...editedBriefFields };
    for (const key of staleKeys) {
      if (key in derived) {
        nextBrief[key] = derived[key];
        delete nextEdited[key];
      }
    }
    setEditedBriefFields(nextEdited);
    setStaleBriefFields({});
    setAnalysis((prev) => (prev ? { ...prev, brief: nextBrief } : prev));
  };

  const handleToggleDeliverable = (index) => {
    if (!analysis) return;
    const nextDeliverables = analysis.deliverablesChecklist.map((item, i) =>
      i === index ? { ...item, completed: !item.completed, userEdited: true } : item
    );
    synchroniseState(analysis.requirements, analysis.clarificationQuestions, nextDeliverables);
  };

  const handleUpdateDeliverableTitle = (index, title) => {
    if (!analysis) return;
    const nextDeliverables = analysis.deliverablesChecklist.map((item, i) =>
      i === index ? { ...item, title, userEdited: true, needsSyncReview: false } : item
    );
    synchroniseState(analysis.requirements, analysis.clarificationQuestions, nextDeliverables);
  };

  const handleUpdateDeliverable = (index, description) => {
    if (!analysis) return;
    const nextDeliverables = analysis.deliverablesChecklist.map((item, i) =>
      i === index ? { ...item, description, userEdited: true, needsSyncReview: false } : item
    );
    synchroniseState(analysis.requirements, analysis.clarificationQuestions, nextDeliverables);
  };

  const handleUpdateDeliverableStatus = (index, status) => {
    if (!analysis) return;
    const nextDeliverables = analysis.deliverablesChecklist.map((item, i) =>
      i === index ? { ...item, status, userEdited: true, needsSyncReview: false } : item
    );
    synchroniseState(analysis.requirements, analysis.clarificationQuestions, nextDeliverables);
  };

  const handleAddDeliverable = (description) => {
    if (!analysis) return;
    const nextItem = {
      id: `del-custom-${Date.now()}`,
      title: description,
      description,
      sourceRequirementOrReason: 'Added by reviewer',
      status: 'To be confirmed',
      relatedClarification: null,
      completed: false,
      includedFunctionalFeatures: [],
      userEdited: true,
      userCreated: true,
      needsSyncReview: false,
      sourceRequirementRemoved: false,
    };
    const nextDeliverables = [...analysis.deliverablesChecklist, nextItem];
    synchroniseState(analysis.requirements, analysis.clarificationQuestions, nextDeliverables);
  };

  const handleRemoveDeliverable = (index) => {
    if (!analysis) return;
    if (selectedItem?.type === 'deliverable') {
      if (selectedItem.index === index) setSelectedItem(null);
      else if (selectedItem.index > index) setSelectedItem({ type: 'deliverable', index: selectedItem.index - 1 });
    }
    const nextDeliverables = analysis.deliverablesChecklist.filter((_, i) => i !== index);
    synchroniseState(analysis.requirements, analysis.clarificationQuestions, nextDeliverables);
  };

  const publicReviewToken = extractReviewToken(pathname);
  if (publicReviewToken) {
    return <PublicReviewPage token={publicReviewToken} onGoHome={() => navigatePath('/')} />;
  }

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#111111] lg:flex">
      <Sidebar
        viewMode={viewMode}
        onSelectView={handleSelectView}
        hasAnalysis={Boolean(analysis)}
        onNewAnalysis={handleReset}
        isMobileOpen={isMobileNavOpen}
        onCloseMobile={() => setIsMobileNavOpen(false)}
        projectCount={projects.length}
        user={user}
      />

      <div className="flex min-w-0 flex-1 flex-col bg-[#FFFFFF]">
        <WorkspaceHeader
          viewMode={viewMode}
          analysis={analysis}
          activeProject={activeProject}
          reviewCount={projectReviews.length}
          user={user}
          demoEnabled={Boolean(demoConfig?.enabled)}
          onOpenMobileNav={() => setIsMobileNavOpen(true)}
          onGoWorkspace={() => setViewMode('workspace')}
          onOpenInspector={() => setIsInspectorOpen(true)}
          onReset={handleReset}
          onSaveProject={handleSaveProjectTrigger}
          isSavingProject={isSavingProject}
          onOpenVersions={() => setVersionsOpen(true)}
          onOpenShareReview={() => setReviewsModalOpen(true)}
          onOpenExportIntegrations={(tab) => handleOpenExport(tab)}
          onQuickDemo={handleShowJudgeDemoCredentials}
          onLogout={handleLogout}
        />

        <div className="flex min-w-0 flex-1">
          <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:px-10">
            <div
              className={`mx-auto w-full space-y-6 ${
                viewMode === 'workspace'
                  ? analysis || isLoading
                    ? 'max-w-[1120px]'
                    : 'max-w-[1080px]'
                  : 'max-w-5xl'
              } ${!analysis && !isLoading && viewMode === 'workspace' ? 'py-5 sm:py-8' : ''}`}
            >
              {workspaceError && (
                <div
                  role="alert"
                  className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-[#666666] bg-[#F4F4F2] px-4 py-2.5 text-xs font-medium text-[#111111]"
                >
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[#111111]" strokeWidth={1.75} aria-hidden="true" />
                    <span>{workspaceError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWorkspaceError('')}
                    aria-label="Dismiss error banner"
                    className="rounded p-1 text-[#555555] hover:bg-[#E8E8E6] hover:text-[#111111]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {workspaceNotice && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-lg border border-[#D2D2CF] bg-[#FAFAFA] px-4 py-2.5 text-xs font-medium text-[#111111]"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#111111]" strokeWidth={1.75} aria-hidden="true" />
                  <span>{workspaceNotice}</span>
                </div>
              )}

              {viewMode === 'projects' && user ? (
                <ProjectsDashboard
                  user={user}
                  projects={projects}
                  isLoading={projectsLoading}
                  onOpenProject={handleOpenProject}
                  onCreateNewAnalysis={performReset}
                  onUpdateProjectMeta={handleUpdateProjectMeta}
                  onDeleteProject={handleDeleteProject}
                  onResetDemoWorkspace={user.demo ? handleResetDemoWorkspace : null}
                  onOpenReviewDashboard={() => handleSelectView('reviews')}
                />
              ) : viewMode === 'reviews' && user ? (
                <ClientReviewDashboardView
                  dashboard={reviewDashboard}
                  isLoading={reviewDashboardLoading}
                  onRefresh={refreshReviewDashboard}
                  onOpenProject={handleOpenProject}
                  onGetReviewDetail={getDeveloperReviewDetail}
                  onAddDeveloperComment={addDeveloperReviewComment}
                  onRevokeReview={revokeClientReview}
                />
              ) : (
                <>
                  {!analysis && (
                    <RequestForm
                      rawText={rawText}
                      onRawTextChange={(val) => {
                        setRawText(val);
                        if (validationError) setValidationError('');
                      }}
                      projectType={projectType}
                      onProjectTypeChange={setProjectType}
                      onSubmit={handleSubmit}
                      onClear={handleClear}
                      onLoadSample={handleLoadSample}
                      isLoading={isLoading}
                      validationError={validationError}
                      apiError={apiError}
                    />
                  )}

                  {analysis && (
                    <div className="space-y-8" aria-live="polite">
                      <div role="tablist" aria-label="Project review sections" className="sticky top-16 z-20 flex min-w-0 gap-1 overflow-x-auto border-b border-[#E2E6E7] bg-white/95 py-2 backdrop-blur">
                        {ANALYSIS_TABS.map(([tab, label], index) => (
                          <button
                            key={tab}
                            id={`analysis-tab-${tab}`}
                            type="button"
                            role="tab"
                            aria-selected={analysisTab === tab}
                            aria-controls="analysis-panel"
                            tabIndex={analysisTab === tab ? 0 : -1}
                            onClick={() => {
                              setAnalysisTab(tab);
                              if (analysisTab !== tab) window.scrollTo({ left: 0, top: 0, behavior: 'smooth' });
                            }}
                            onKeyDown={(event) => {
                              const nextIndexByKey = {
                                ArrowRight: (index + 1) % ANALYSIS_TABS.length,
                                ArrowLeft: (index - 1 + ANALYSIS_TABS.length) % ANALYSIS_TABS.length,
                                Home: 0,
                                End: ANALYSIS_TABS.length - 1,
                              };
                              const nextIndex = nextIndexByKey[event.key];
                              if (nextIndex === undefined) return;
                              event.preventDefault();
                              const nextTab = ANALYSIS_TABS[nextIndex][0];
                              setAnalysisTab(nextTab);
                              document.getElementById(`analysis-tab-${nextTab}`)?.focus();
                            }}
                            className={`shrink-0 rounded-md px-3 py-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#326456] ${analysisTab === tab ? 'bg-[#17191B] font-medium text-white' : 'text-[#5F6870] hover:bg-[#F5F6F6] hover:text-[#17191B]'}`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      <div
                        id="analysis-panel"
                        role="tabpanel"
                        aria-labelledby={`analysis-tab-${analysisTab}`}
                        tabIndex={0}
                        className="min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#326456]"
                      >
                      {analysisTab === 'overview' && <>
                      <div className="rounded-lg border border-[#E8E8E6] bg-[#FFFFFF] px-4 py-2.5 text-xs leading-relaxed text-[#555555]">
                        <div className="flex items-start gap-2">
                          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#111111]" strokeWidth={1.75} aria-hidden="true" />
                          <p>
                            AI generated this first draft. Review the requirements and open questions before sharing it with your client.
                          </p>
                        </div>
                      </div>

                      <ExecutiveSummaryPanel
                        analysis={analysis}
                        counts={counts}
                        highlightedSpan={highlightedSpan}
                        activeProject={activeProject}
                      />

                      <CopyActionsBar analysis={analysis} />

                      </>}

                      {analysisTab === 'requirements' && <>
                      <RequirementsSection
                        requirements={analysis.requirements}
                        counts={counts}
                        selectedIndex={selectedItem?.type === 'requirement' ? selectedItem.index : null}
                        onSelectRequirement={(idx) => handleSelectItem('requirement', idx)}
                        onInspectRequirement={(idx) => handleSelectItem('requirement', idx, true)}
                        onUpdateRequirement={handleUpdateRequirement}
                        onReclassifyRequirement={handleReclassifyRequirement}
                        onToggleEditReviewed={handleToggleEditReviewed}
                        onRemoveRequirement={handleRemoveRequirement}
                      />
                      </>}

                      {analysisTab === 'questions' && <>
                      <GapsAndQuestionsSection
                        vagueExpressions={analysis.vagueExpressions}
                        missingChecklist={analysis.missingInformationChecklist}
                        clarificationQuestions={analysis.clarificationQuestions}
                        selectedQuestionIndex={selectedItem?.type === 'question' ? selectedItem.index : null}
                        onSelectQuestion={(idx) => handleSelectItem('question', idx)}
                        onInspectQuestion={(idx) => handleSelectItem('question', idx, true)}
                        onUpdateQuestion={handleUpdateQuestion}
                        onRemoveQuestion={handleRemoveQuestion}
                      />
                      </>}

                      {analysisTab === 'deliverables' && <>
                      <DeliverablesSection
                        deliverables={analysis.deliverablesChecklist}
                        selectedIndex={selectedItem?.type === 'deliverable' ? selectedItem.index : null}
                        onSelectDeliverable={(idx) => handleSelectItem('deliverable', idx)}
                        onInspectDeliverable={(idx) => handleSelectItem('deliverable', idx, true)}
                        onToggleDeliverable={handleToggleDeliverable}
                        onUpdateDeliverableTitle={handleUpdateDeliverableTitle}
                        onUpdateDeliverable={handleUpdateDeliverable}
                        onUpdateDeliverableStatus={handleUpdateDeliverableStatus}
                        onAddDeliverable={handleAddDeliverable}
                        onRemoveDeliverable={handleRemoveDeliverable}
                      />
                      </>}

                      {analysisTab === 'brief' && <>
                      <EditableBriefSection
                        brief={analysis.brief}
                        resolvedProjectType={analysis.resolvedProjectType}
                        editedFields={editedBriefFields}
                        staleFields={staleBriefFields}
                        onUpdateBrief={handleUpdateBrief}
                        onSyncField={handleSyncBriefField}
                        onSyncAllStale={handleSyncAllStaleBriefFields}
                      />
                      </>}

                      {analysisTab === 'update' && <>
                      <RequestForm
                        hasAnalysis
                        rawText={rawText}
                        onRawTextChange={(val) => {
                          setRawText(val);
                          if (validationError) setValidationError('');
                        }}
                        projectType={projectType}
                        onProjectTypeChange={setProjectType}
                        onSubmit={handleSubmit}
                        onFollowUpSubmit={(nextText) => handleSubmit(nextText)}
                        onClear={handleClear}
                        onLoadSample={handleLoadSample}
                        isLoading={isLoading}
                        validationError={validationError}
                        apiError={apiError}
                      />
                      </>}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </main>

          {viewMode === 'workspace' && Boolean(analysis) && (
            <PropertiesPanel
              analysis={analysis}
              counts={counts}
              activeProject={activeProject}
              selectedItem={selectedItem}
              onClearSelection={() => setSelectedItem(null)}
              onSelectQuestion={(idx) => handleSelectItem('question', idx)}
              onUpdateRequirement={handleUpdateRequirement}
              onReclassifyRequirement={handleReclassifyRequirement}
              onToggleEditReviewed={handleToggleEditReviewed}
              onRemoveRequirement={handleRemoveRequirement}
              onUpdateQuestion={handleUpdateQuestion}
              onRemoveQuestion={handleRemoveQuestion}
              onUpdateDeliverableTitle={handleUpdateDeliverableTitle}
              onUpdateDeliverable={handleUpdateDeliverable}
              onUpdateDeliverableStatus={handleUpdateDeliverableStatus}
              onToggleDeliverable={handleToggleDeliverable}
              onRemoveDeliverable={handleRemoveDeliverable}
              isDrawerOpen={isInspectorOpen}
              onCloseDrawer={() => setIsInspectorOpen(false)}
            />
          )}
        </div>
      </div>

      {authModalOpen && (
        <AuthModal
          open={authModalOpen}
          onClose={() => {
            setAuthModalOpen(false);
            setShowDemoCredentials(false);
            pendingActionRef.current = null;
          }}
          demoConfig={demoConfig}
          onLogin={handleLogin}
          onRegister={handleRegister}
          contextMessage={authContextMessage}
          showDemoCredentials={showDemoCredentials}
        />
      )}

      {saveModalOpen && (
        <SaveProjectModal
          open={saveModalOpen}
          onClose={() => setSaveModalOpen(false)}
          isExistingProject={Boolean(activeProject)}
          defaultTitle={
            analysis?.resolvedProjectType
              ? `${analysis.resolvedProjectType} Brief`
              : 'BriefReady Project'
          }
          defaultProjectType={analysis?.requestedProjectType || projectType}
          onSubmit={handleSaveProjectSubmit}
        />
      )}

      {versionsOpen && (
        <VersionHistoryDrawer
          open={versionsOpen}
          onClose={() => setVersionsOpen(false)}
          project={activeProject}
          versions={projectVersions}
          currentVersionNumber={activeProject?.currentVersionNumber}
          onSelectVersion={handleSelectVersion}
          onRestoreVersion={handleRestoreVersion}
          onCompareVersions={compareProjectVersions}
        />
      )}

      {reviewsModalOpen && (
        <ClientReviewManagerModal
          open={reviewsModalOpen}
          onClose={() => setReviewsModalOpen(false)}
          project={activeProject}
          reviews={projectReviews}
          onRefreshReviews={refreshProjectReviews}
          onCreateReview={createProjectReview}
          onRevokeReview={revokeClientReview}
          onGetReviewDetail={getDeveloperReviewDetail}
          onAddDeveloperComment={addDeveloperReviewComment}
        />
      )}

      {exportModalState.open && (
        <ExportAndIntegrationsModal
          open={exportModalState.open}
          initialTab={exportModalState.tab}
          onClose={() => setExportModalState({ open: false, tab: 'documents' })}
          project={activeProject}
          analysis={analysis}
          onRequireSaveProject={() => {
            setExportModalState({ open: false, tab: 'documents' });
            handleSaveProjectTrigger();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        tone={confirmState?.tone || 'warning'}
        onConfirm={() => confirmState?.onConfirm?.()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
