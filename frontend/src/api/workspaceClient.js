import { apiRequest } from './httpClient';
import {
  buildScopeKey,
  clearScopeIndexedDb,
  deleteProjectFromIndexedDb,
  getProjectSnapshotFromIndexedDb,
  listProjectsMergedFromIndexedDb,
  saveProjectSnapshotToIndexedDb,
  saveVersionDetailToIndexedDb,
  updateProjectMetaInIndexedDb,
} from '../utils/projectIndexedDb';

let activeScopeKey = 'anonymous';
const AUTH_REQUEST_TIMEOUT_MS = 90_000;

export function setWorkspaceUserScope(user) {
  activeScopeKey = buildScopeKey(user);
}

export function getAuthMe() {
  return apiRequest('/api/auth/me', { method: 'GET', timeoutMs: AUTH_REQUEST_TIMEOUT_MS });
}

export function getDemoConfig() {
  return apiRequest('/api/auth/demo-config', { method: 'GET', timeoutMs: AUTH_REQUEST_TIMEOUT_MS });
}

export function warmBackend() {
  return apiRequest('/api/health', { method: 'GET', timeoutMs: AUTH_REQUEST_TIMEOUT_MS });
}

export function registerAccount({ name, email, password }) {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: { name, email, password },
    timeoutMs: AUTH_REQUEST_TIMEOUT_MS,
  });
}

export function loginAccount({ email, password }) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email, password },
    timeoutMs: AUTH_REQUEST_TIMEOUT_MS,
  });
}

export async function resetDemoWorkspace() {
  const res = await apiRequest('/api/auth/demo-reset', {
    method: 'POST',
  });
  await clearScopeIndexedDb(activeScopeKey);
  return res;
}

export function logoutAccount() {
  return apiRequest('/api/auth/logout', {
    method: 'POST',
  });
}

export async function listProjects() {
  const serverProjects = await apiRequest('/api/projects', { method: 'GET' });
  return listProjectsMergedFromIndexedDb(activeScopeKey, Array.isArray(serverProjects) ? serverProjects : []);
}

export async function createProject({ title, clientName, description, projectType, initialPayload, changeSummary }) {
  const detail = await apiRequest('/api/projects', {
    method: 'POST',
    body: { title, clientName, description, projectType, initialPayload, changeSummary },
  });
  await saveProjectSnapshotToIndexedDb(activeScopeKey, detail);
  return detail;
}

export async function ensureProjectSynced(projectId) {
  if (!projectId) return null;
  const cached = await getProjectSnapshotFromIndexedDb(activeScopeKey, projectId);
  if (!cached?.project || !cached?.currentVersion?.payload) {
    return null;
  }
  return apiRequest(`/api/projects/${projectId}/sync`, {
    method: 'PUT',
    body: {
      title: cached.project.title,
      clientName: cached.project.clientName || '',
      description: cached.project.description || '',
      projectType: cached.project.projectType || cached.currentVersion.projectType || 'AUTO_DETECT',
      changeSummary: cached.currentVersion.changeSummary || 'Restored from browser IndexedDB',
      initialPayload: cached.currentVersion.payload,
    },
  });
}

export async function getProjectDetail(projectId) {
  try {
    const detail = await apiRequest(`/api/projects/${projectId}`, { method: 'GET' });
    await saveProjectSnapshotToIndexedDb(activeScopeKey, detail);
    return detail;
  } catch (err) {
    const cached = await getProjectSnapshotFromIndexedDb(activeScopeKey, projectId);
    if (err?.status === 404 && cached?.currentVersion?.payload) {
      await ensureProjectSynced(projectId).catch(() => null);
      return cached;
    }
    throw err;
  }
}

export async function updateProjectMeta(projectId, { title, clientName, description, status }) {
  let updated;
  try {
    updated = await apiRequest(`/api/projects/${projectId}`, {
      method: 'PATCH',
      body: { title, clientName, description, status },
    });
  } catch (err) {
    if (err?.status === 404) {
      await ensureProjectSynced(projectId);
      updated = await apiRequest(`/api/projects/${projectId}`, {
        method: 'PATCH',
        body: { title, clientName, description, status },
      });
    } else {
      throw err;
    }
  }
  await updateProjectMetaInIndexedDb(activeScopeKey, updated);
  return updated;
}

export async function deleteProject(projectId) {
  try {
    const res = await apiRequest(`/api/projects/${projectId}`, {
      method: 'DELETE',
    });
    await deleteProjectFromIndexedDb(activeScopeKey, projectId);
    return res;
  } catch (err) {
    if (err?.status === 404) {
      await deleteProjectFromIndexedDb(activeScopeKey, projectId);
      return { deleted: true, projectId };
    }
    throw err;
  }
}

export async function saveProjectVersion(projectId, { payload, changeSummary }) {
  let detail;
  try {
    detail = await apiRequest(`/api/projects/${projectId}/versions`, {
      method: 'POST',
      body: { payload, changeSummary },
    });
  } catch (err) {
    if (err?.status === 404) {
      await ensureProjectSynced(projectId);
      detail = await apiRequest(`/api/projects/${projectId}/versions`, {
        method: 'POST',
        body: { payload, changeSummary },
      });
    } else {
      throw err;
    }
  }
  await saveProjectSnapshotToIndexedDb(activeScopeKey, detail);
  return detail;
}

export async function getProjectVersion(projectId, versionNumber) {
  try {
    const detail = await apiRequest(`/api/projects/${projectId}/versions/${versionNumber}`, {
      method: 'GET',
    });
    await saveVersionDetailToIndexedDb(activeScopeKey, projectId, detail);
    return detail;
  } catch (err) {
    const cached = await getProjectSnapshotFromIndexedDb(activeScopeKey, projectId);
    const localVer = cached?.versionDetails?.[String(versionNumber)];
    if (err?.status === 404 && localVer) {
      return localVer;
    }
    throw err;
  }
}

export async function restoreProjectVersion(projectId, versionNumber) {
  let detail;
  try {
    detail = await apiRequest(`/api/projects/${projectId}/versions/${versionNumber}/restore`, {
      method: 'POST',
    });
  } catch (err) {
    if (err?.status === 404) {
      await ensureProjectSynced(projectId);
      detail = await apiRequest(`/api/projects/${projectId}/versions/${versionNumber}/restore`, {
        method: 'POST',
      });
    } else {
      throw err;
    }
  }
  await saveProjectSnapshotToIndexedDb(activeScopeKey, detail);
  return detail;
}

export function compareProjectVersions(projectId, leftVersion, rightVersion) {
  return apiRequest(`/api/projects/${projectId}/versions/compare?left=${leftVersion}&right=${rightVersion}`, {
    method: 'GET',
  });
}

export function serializeWorkspaceToVersionPayload(analysis, editedBriefFields, staleBriefFields) {
  return {
    originalRequest: analysis.originalRequest,
    requestedProjectType: analysis.requestedProjectType || 'AUTO_DETECT',
    resolvedProjectType: analysis.resolvedProjectType || null,
    projectTypeConfidence: analysis.projectTypeConfidence || null,
    projectTypeRationale: analysis.projectTypeRationale || null,
    executiveSummary: analysis.executiveSummary || null,
    requirements: (analysis.requirements || []).map((req) => ({
      requirement: req.requirement,
      classification: req.classification,
      sourceEvidence: req.sourceEvidence,
      reason: req.reason,
      semanticCategory: req.semanticCategory || null,
      edited: Boolean(req.userEdited || req.userEditedText || req.userReclassified),
      reviewed: Boolean(req.editReviewed),
      originalServerQuote: req._originalQuote ?? req.sourceEvidence?.sourceQuote ?? null,
    })),
    counts: analysis.counts || null,
    vagueExpressions: analysis.vagueExpressions || [],
    missingInformationChecklist: analysis.missingInformationChecklist || [],
    clarificationQuestions: analysis.clarificationQuestions || [],
    brief: analysis.brief,
    deliverablesChecklist: analysis.deliverablesChecklist || [],
    humanReviewNotice: analysis.humanReviewNotice || null,
    editedBriefFields: editedBriefFields || {},
    staleBriefFields: staleBriefFields || {},
  };
}

export function hydrateWorkspaceFromVersion(versionDetail) {
  const payload = versionDetail?.payload;
  if (!payload) {
    return null;
  }
  const analysis = {
    originalRequest: payload.originalRequest,
    requestedProjectType: payload.requestedProjectType || 'AUTO_DETECT',
    resolvedProjectType: payload.resolvedProjectType,
    projectTypeConfidence: payload.projectTypeConfidence,
    projectTypeRationale: payload.projectTypeRationale,
    executiveSummary: payload.executiveSummary,
    requirements: (payload.requirements || []).map((req) => ({
      requirement: req.requirement,
      originalRequirement: req.requirement,
      classification: req.classification,
      originalClassification: req.classification,
      sourceEvidence: req.sourceEvidence,
      reason: req.reason,
      semanticCategory: req.semanticCategory,
      userEdited: Boolean(req.edited),
      userEditedText: Boolean(req.edited),
      userReclassified: false,
      editReviewed: Boolean(req.reviewed),
      _originalQuote: req.originalServerQuote ?? req.sourceEvidence?.sourceQuote ?? null,
    })),
    counts: payload.counts,
    vagueExpressions: payload.vagueExpressions || [],
    missingInformationChecklist: payload.missingInformationChecklist || [],
    clarificationQuestions: payload.clarificationQuestions || [],
    brief: payload.brief,
    deliverablesChecklist: payload.deliverablesChecklist || [],
    humanReviewNotice: payload.humanReviewNotice,
  };
  return {
    analysis,
    editedBriefFields: payload.editedBriefFields || {},
    staleBriefFields: payload.staleBriefFields || {},
  };
}
