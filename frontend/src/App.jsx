import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Info, Sparkles } from 'lucide-react';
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
  loginDemoAccount,
  logoutAccount,
  registerAccount,
  resetDemoWorkspace,
  restoreProjectVersion,
  saveProjectVersion,
  serializeWorkspaceToVersionPayload,
  setWorkspaceUserScope,
  updateProjectMeta,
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

  const [activeSection, setActiveSection] = useState('overview');
  const [selectedItem, setSelectedItem] = useState(null);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const navLockUntilRef = useRef(0);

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
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [reviewsModalOpen, setReviewsModalOpen] = useState(false);
  const [exportModalState, setExportModalState] = useState({ open: false, tab: 'documents' });
  const [workspaceNotice, setWorkspaceNotice] = useState('');

  const pendingActionRef = useRef(null);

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
        }
      } catch {
        // Non-blocking init preserves Round 2 anonymous workspace cleanly
      }
    };
    initSession();
    return () => {
      active = false;
    };
  }, [refreshProjectsList]);

  useEffect(() => {
    if (!analysis || viewMode !== 'workspace' || typeof window === 'undefined' || typeof document === 'undefined') {
      return undefined;
    }

    const sectionPairs = [
      ['overview', 'overview-section'],
      ['requirements', 'requirements-section'],
      ['missing', 'missing-section'],
      ['questions', 'questions-section'],
      ['deliverables', 'deliverables-section'],
      ['brief', 'brief-section'],
    ];

    const updateActiveFromScroll = () => {
      if (Date.now() < navLockUntilRef.current) {
        return;
      }

      const headerEl = document.querySelector('header');
      const headerHeight = headerEl ? headerEl.getBoundingClientRect().height : 56;
      const anchorOffset = Math.max(headerHeight + 96, Math.round(window.innerHeight * 0.28));

      const docEl = document.documentElement;
      if (docEl && docEl.scrollHeight > window.innerHeight && window.innerHeight + window.scrollY >= docEl.scrollHeight - 24) {
        const briefEl = document.getElementById('brief-section');
        if (briefEl && briefEl.getBoundingClientRect().top < window.innerHeight * 0.85) {
          setActiveSection('brief');
          return;
        }
      }

      let current = 'overview';
      for (const [sectionId, elementId] of sectionPairs) {
        const el = document.getElementById(elementId);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= anchorOffset) {
          current = sectionId;
        }
      }
      setActiveSection(current);
    };

    window.addEventListener('scroll', updateActiveFromScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateActiveFromScroll);
    };
  }, [analysis, viewMode]);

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

  const showNotice = (msg) => {
    setWorkspaceNotice(msg);
    setTimeout(() => {
      setWorkspaceNotice((prev) => (prev === msg ? '' : prev));
    }, 4500);
  };

  const applyProjectDetail = (detail) => {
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
    setProjectVersions(detail.versions || []);
    setSelectedItem(null);
    setActiveSection('overview');
    setViewMode('workspace');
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

  const handleDemoLogin = async () => {
    const res = await loginDemoAccount();
    await handleAuthenticated(
      res.user,
      'Judge Demo Sandbox active — sample versioned projects and client reviews are loaded in My Projects.'
    );
    if (!analysis) {
      setViewMode('projects');
    }
  };

  const handleLogout = async () => {
    await logoutAccount();
    setWorkspaceUserScope(null);
    setUser(null);
    setProjects([]);
    setActiveProject(null);
    setProjectVersions([]);
    setProjectReviews([]);
    setReviewDashboard(null);
    setViewMode('workspace');
    showNotice('Signed out cleanly.');
  };

  const handleResetDemoWorkspace = () => {
    setConfirmState({
      title: 'Reset Judge Demo Workspace?',
      message: 'This restores the pre-seeded Dental Clinic and Cafe showcase projects for the Judge Demo user.',
      confirmLabel: 'Reset Demo Data',
      tone: 'warning',
      onConfirm: async () => {
        setConfirmState(null);
        await resetDemoWorkspace();
        setActiveProject(null);
        setProjectVersions([]);
        await refreshProjectsList();
        showNotice('Judge Demo workspace reset to clean showcase state.');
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
    setAuthModalOpen(true);
  };

  const handleSelectView = (nextView) => {
    if (nextView === 'workspace') {
      setViewMode('workspace');
      return;
    }
    if (nextView === 'projects') {
      requireAuthThen('Sign in or click Try Judge Demo to open your saved browser workspaces and versions.', () => {
        setViewMode('projects');
        refreshProjectsList();
      });
      return;
    }
    if (nextView === 'reviews') {
      requireAuthThen('Sign in or click Try Judge Demo to inspect client approvals and comments.', () => {
        setViewMode('reviews');
        refreshReviewDashboard();
      });
    }
  };

  const handleOpenProject = async (projectId) => {
    try {
      const detail = await getProjectDetail(projectId);
      applyProjectDetail(detail);
      showNotice(`Loaded ${detail.project.title} (v${detail.project.currentVersionNumber}).`);
    } catch (err) {
      setApiError(err.message || 'Could not open saved project.');
    }
  };

  const handleSaveProjectTrigger = () => {
    if (!analysis) return;
    requireAuthThen(
      'Sign in or use Try Judge Demo to save this analysis into your browser workspace — your unsaved edits remain ready.',
      () => setSaveModalOpen(true)
    );
  };

  const handleSaveProjectSubmit = async ({ title, clientName, description, projectType: pt, changeSummary }) => {
    const payload = serializeWorkspaceToVersionPayload(analysis, editedBriefFields, staleBriefFields);
    if (activeProject) {
      const detail = await saveProjectVersion(activeProject.id, { payload, changeSummary });
      applyProjectDetail(detail);
      await refreshProjectsList();
      if (detail.duplicateSkipped) {
        showNotice(`No workspace changes detected — kept current version v${detail.project.currentVersionNumber} (duplicate version skipped).`);
      } else {
        showNotice(`Saved immutable version v${detail.project.currentVersionNumber}.`);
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
    showNotice(`Saved new project "${detail.project.title}" as v1.`);
  };

  const handleSelectVersion = async (projectId, versionNumber) => {
    const verDetail = await getProjectVersion(projectId, versionNumber);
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
  };

  const handleRestoreVersion = async (projectId, versionNumber) => {
    const detail = await restoreProjectVersion(projectId, versionNumber);
    applyProjectDetail(detail);
    await refreshProjectsList();
    setVersionsOpen(false);
    showNotice(`Restored v${versionNumber} cleanly as new version v${detail.project.currentVersionNumber}.`);
  };

  const handleUpdateProjectMeta = async (projectId, meta) => {
    const updated = await updateProjectMeta(projectId, meta);
    await refreshProjectsList();
    if (activeProject?.id === projectId) {
      setActiveProject(updated);
    }
    showNotice(`Updated project metadata for "${updated.title}".`);
  };

  const handleDeleteProject = (project) => {
    setConfirmState({
      title: `Delete "${project.title}"?`,
      message: 'This permanently deletes the project, all immutable versions, client review links, and export mappings.',
      confirmLabel: 'Delete Project',
      tone: 'danger',
      onConfirm: async () => {
        setConfirmState(null);
        await deleteProject(project.id);
        if (activeProject?.id === project.id) {
          setActiveProject(null);
          setProjectVersions([]);
        }
        await refreshProjectsList();
        showNotice(`Deleted "${project.title}".`);
      },
    });
  };

  const handleOpenExport = (tab = 'documents') => {
    requireAuthThen(
      'Sign in or use Try Judge Demo to export PDF/DOCX files or configure Jira/Linear integrations.',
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

  const handleSubmit = async () => {
    setValidationError('');
    setApiError('');

    if (!rawText || !rawText.trim()) {
      setValidationError('Please enter a client request before running analysis.');
      return;
    }
    if (rawText.length > MAX_REQUEST_LENGTH) {
      setValidationError(`Request text must not exceed ${MAX_REQUEST_LENGTH.toLocaleString()} characters.`);
      return;
    }

    setOriginalAnalysis(null);
    setAnalysis(null);
    setActiveProject(null);
    setProjectVersions([]);
    setEditedBriefFields({});
    setStaleBriefFields({});
    setSelectedItem(null);
    setActiveSection('overview');
    setIsLoading(true);
    try {
      const result = await analyzeRequest({ rawText, projectType });
      const { originalAnalysis: snapshot, currentAnalysis } = normalizeAnalysisState(result);
      setOriginalAnalysis(snapshot);
      setAnalysis(currentAnalysis);
    } catch (error) {
      setApiError(error?.message || 'An unexpected error occurred during analysis.');
    } finally {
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
    setActiveSection('overview');
    setIsInspectorOpen(false);
    setRawText('');
    setProjectType('AUTO_DETECT');
    setValidationError('');
    setApiError('');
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

  const handleNavigateSection = (sectionId, elementId) => {
    navLockUntilRef.current = Date.now() + 700;
    setActiveSection(sectionId);
    if (sectionId === 'overview') {
      setSelectedItem(null);
    }
    if (typeof document !== 'undefined') {
      const el = document.getElementById(elementId);
      if (el) {
        const headerEl = document.querySelector('header');
        const offset = (headerEl ? headerEl.getBoundingClientRect().height : 56) + 20;
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
          const targetTop = el.getBoundingClientRect().top + window.scrollY - offset;
          window.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
        } else {
          el.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
        }
      }
    }
  };

  const handleSelectItem = (type, index, openDrawer = false) => {
    setSelectedItem({ type, index });
    if (type === 'requirement') setActiveSection('requirements');
    if (type === 'question') setActiveSection('questions');
    if (type === 'deliverable') setActiveSection('deliverables');
    if (openDrawer && typeof window !== 'undefined' && window.innerWidth < 1280) {
      setIsInspectorOpen(true);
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
    <div className="min-h-screen bg-[#F7F8FC] text-[#202939] lg:flex">
      <Sidebar
        viewMode={viewMode}
        onSelectView={handleSelectView}
        hasAnalysis={Boolean(analysis)}
        activeSection={activeSection}
        counts={counts}
        missingCount={analysis?.missingInformationChecklist?.length ?? null}
        questionsCount={analysis?.clarificationQuestions?.length ?? null}
        deliverablesCount={analysis?.deliverablesChecklist?.length ?? null}
        onNavigate={handleNavigateSection}
        onNewAnalysis={handleReset}
        isMobileOpen={isMobileNavOpen}
        onCloseMobile={() => setIsMobileNavOpen(false)}
        projectCount={projects.length}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <WorkspaceHeader
          viewMode={viewMode}
          analysis={analysis}
          activeProject={activeProject}
          user={user}
          demoEnabled={Boolean(demoConfig?.enabled)}
          onOpenMobileNav={() => setIsMobileNavOpen(true)}
          onOpenInspector={() => setIsInspectorOpen(true)}
          onReset={handleReset}
          onSaveProject={handleSaveProjectTrigger}
          onOpenVersions={() => setVersionsOpen(true)}
          onOpenShareReview={() => setReviewsModalOpen(true)}
          onOpenExportIntegrations={(tab) => handleOpenExport(tab)}
          onOpenAuth={() => {
            setAuthContextMessage('');
            setAuthModalOpen(true);
          }}
          onQuickDemo={handleDemoLogin}
          onLogout={handleLogout}
        />

        <div className="flex min-w-0 flex-1">
          <main className="min-w-0 flex-1 space-y-5 p-4 sm:p-5 lg:p-6">
            {workspaceNotice && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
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
                {!user && demoConfig?.enabled && !analysis && (
                  <div className="flex flex-col gap-3 rounded-xl border border-[#7776D8]/35 bg-[#F5F6FF] p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-2.5">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#4F4EC0]" aria-hidden="true" />
                      <div className="space-y-1.5 text-xs leading-relaxed text-[#202939]">
                        <div>
                          <strong>Evaluating BriefReady?</strong> Analyze any request anonymously below, or launch the{' '}
                          <strong>Judge Demo Sandbox</strong> to inspect saved multi-version projects, client approval links, PDF/DOCX exports, and Jira/Linear integrations.
                        </div>
                        {demoConfig.email && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px] text-[#475467]">
                            <span>
                              <strong className="text-[#202939]">Demo Email:</strong>{' '}
                              <code className="font-mono text-[#4F4EC0]">{demoConfig.email}</code>
                            </span>
                            {demoConfig.password && (
                              <span>
                                <strong className="text-[#202939]">Password:</strong>{' '}
                                <code className="font-mono text-[#4F4EC0]">{demoConfig.password}</code>
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAuthModalOpen(true)}
                        className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-medium text-[#202939] transition hover:bg-[#F7F8FC]"
                      >
                        Sign In
                      </button>
                      <button
                        type="button"
                        onClick={handleDemoLogin}
                        className="rounded-lg bg-[#5B5AC7] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#4F4EC0]"
                      >
                        Try Judge Demo
                      </button>
                    </div>
                  </div>
                )}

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

                {!analysis && !isLoading && (
                  <section
                    aria-label="How BriefReady works"
                    className="grid grid-cols-1 divide-y divide-[#E5E7EB] rounded-xl border border-[#E5E7EB] bg-white shadow-2xs md:grid-cols-3 md:divide-x md:divide-y-0"
                  >
                    <div className="p-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#4F4EC0]">1. Capture Input</p>
                      <p className="mt-1 text-sm font-semibold text-[#202939]">Preserve verbatim client text</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#475467]">
                        Keep the client&apos;s exact wording untouched so every confirmed or unclear finding maps back to
                        real source positions.
                      </p>
                    </div>
                    <div className="p-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#4F4EC0]">2. Verify &amp; Save</p>
                      <p className="mt-1 text-sm font-semibold text-[#202939]">Source Integrity Gate &amp; Versions</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#475467]">
                        Verify quotes deterministically, save immutable browser-persisted project versions, and collect client sign-off via private review links.
                      </p>
                    </div>
                    <div className="p-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#4F4EC0]">3. Review &amp; Export</p>
                      <p className="mt-1 text-sm font-semibold text-[#202939]">PDF, DOCX, Jira &amp; Linear handoff</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#475467]">
                        Download client-ready PDF/DOCX specs, push confirmed requirements to Jira or Linear, or copy Markdown cleanly.
                      </p>
                    </div>
                  </section>
                )}

                {analysis && (
                  <div className="space-y-5" aria-live="polite">
                    <div className="rounded-lg border border-amber-200 bg-[#FFF2D6]/65 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950">
                      <div className="flex items-start gap-2">
                        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                        <p>
                          {analysis.humanReviewNotice ||
                            'Human review required: Review and edit all extracted findings, classifications, and brief fields before sharing with a client.'}
                        </p>
                      </div>
                    </div>

                    <CopyActionsBar
                      analysis={analysis}
                      onOpenExport={(tab) => handleOpenExport(tab)}
                    />

                    <ExecutiveSummaryPanel
                      analysis={analysis}
                      counts={counts}
                      highlightedSpan={highlightedSpan}
                    />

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

                    <EditableBriefSection
                      brief={analysis.brief}
                      resolvedProjectType={analysis.resolvedProjectType}
                      editedFields={editedBriefFields}
                      staleFields={staleBriefFields}
                      onUpdateBrief={handleUpdateBrief}
                      onSyncField={handleSyncBriefField}
                      onSyncAllStale={handleSyncAllStaleBriefFields}
                    />
                  </div>
                )}
              </>
            )}
          </main>

          {viewMode === 'workspace' && (
            <PropertiesPanel
              analysis={analysis}
              counts={counts}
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
            pendingActionRef.current = null;
          }}
          demoConfig={demoConfig}
          onLogin={handleLogin}
          onRegister={handleRegister}
          onDemoLogin={handleDemoLogin}
          contextMessage={authContextMessage}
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
