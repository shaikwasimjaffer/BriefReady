import { apiRequest } from './httpClient';
import { ensureProjectSynced } from './workspaceClient';

async function withProjectSyncRetry(projectId, fn) {
  try {
    return await fn();
  } catch (err) {
    if (err?.status === 404 && projectId) {
      await ensureProjectSynced(projectId);
      return await fn();
    }
    throw err;
  }
}

export function getReviewDashboard() {
  return apiRequest('/api/reviews/dashboard', { method: 'GET' });
}

export function listProjectReviews(projectId) {
  return withProjectSyncRetry(projectId, () =>
    apiRequest(`/api/reviews/projects/${projectId}`, { method: 'GET' })
  );
}

export function createProjectReview(projectId, config) {
  return withProjectSyncRetry(projectId, () =>
    apiRequest(`/api/reviews/projects/${projectId}`, {
      method: 'POST',
      body: config,
    })
  );
}

export function getDeveloperReviewDetail(reviewId) {
  return apiRequest(`/api/reviews/${reviewId}`, { method: 'GET' });
}

export function revokeClientReview(reviewId) {
  return apiRequest(`/api/reviews/${reviewId}/revoke`, {
    method: 'POST',
  });
}

export function addDeveloperReviewComment(reviewId, body, targets = {}) {
  return apiRequest(`/api/reviews/${reviewId}/comments`, {
    method: 'POST',
    body: {
      body,
      requirementKey: targets.requirementKey || null,
      questionId: targets.questionId || null,
    },
  });
}

export function fetchPublicReview(token) {
  return apiRequest(`/api/public/reviews/${encodeURIComponent(token)}`, {
    method: 'GET',
    skipCsrf: true,
  });
}

export function submitPublicRequirementDecision(token, { requirementKey, status, decisionNote, actorName }) {
  return apiRequest(`/api/public/reviews/${encodeURIComponent(token)}/decisions`, {
    method: 'POST',
    skipCsrf: true,
    body: { requirementKey, status, decisionNote, actorName },
  });
}

export function submitPublicQuestionAnswer(token, { questionId, answerText, responderName }) {
  return apiRequest(`/api/public/reviews/${encodeURIComponent(token)}/answers`, {
    method: 'POST',
    skipCsrf: true,
    body: { questionId, answerText, responderName },
  });
}

export function submitPublicReviewComment(token, { requirementKey, questionId, authorName, body }) {
  return apiRequest(`/api/public/reviews/${encodeURIComponent(token)}/comments`, {
    method: 'POST',
    skipCsrf: true,
    body: { requirementKey: requirementKey || null, questionId: questionId || null, authorName, body },
  });
}
