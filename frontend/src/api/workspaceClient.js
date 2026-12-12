import { apiRequest } from './httpClient';

export function getAuthMe() {
  return apiRequest('/api/auth/me', { method: 'GET' });
}

export function getDemoConfig() {
  return apiRequest('/api/auth/demo-config', { method: 'GET' });
}

export function registerAccount({ name, email, password }) {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: { name, email, password },
  });
}

export function loginAccount({ email, password }) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function loginDemoAccount() {
  return apiRequest('/api/auth/demo-login', {
    method: 'POST',
  });
}

export function resetDemoWorkspace() {
  return apiRequest('/api/auth/demo-reset', {
    method: 'POST',
  });
}

export function logoutAccount() {
  return apiRequest('/api/auth/logout', {
    method: 'POST',
  });
}

export function listProjects() {
  return apiRequest('/api/projects', { method: 'GET' });
}

export function createProject({ title, clientName, description, projectType, initialPayload, changeSummary }) {
  return apiRequest('/api/projects', {
    method: 'POST',
    body: { title, clientName, description, projectType, initialPayload, changeSummary },
  });
}

export function getProjectDetail(projectId) {
  return apiRequest(`/api/projects/${projectId}`, { method: 'GET' });
}

export function updateProjectMeta(projectId, { title, clientName, description, status }) {
  return apiRequest(`/api/projects/${projectId}`, {
    method: 'PATCH',
    body: { title, clientName, description, status },
  });
}

export function deleteProject(projectId) {
  return apiRequest(`/api/projects/${projectId}`, {
    method: 'DELETE',
  });
}

export function saveProjectVersion(projectId, { payload, changeSummary }) {
  return apiRequest(`/api/projects/${projectId}/versions`, {
    method: 'POST',
    body: { payload, changeSummary },
  });
}

export function getProjectVersion(projectId, versionNumber) {
  return apiRequest(`/api/projects/${projectId}/versions/${versionNumber}`, {
    method: 'GET',
  });
}

export function restoreProjectVersion(projectId, versionNumber) {
  return apiRequest(`/api/projects/${projectId}/versions/${versionNumber}/restore`, {
    method: 'POST',
  });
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
