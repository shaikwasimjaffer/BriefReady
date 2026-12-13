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

export async function downloadProjectDocument(projectId, format, versionNumber) {
  const versionQuery = versionNumber ? `?version=${encodeURIComponent(versionNumber)}` : '';
  const response = await withProjectSyncRetry(projectId, () =>
    apiRequest(`/api/projects/${projectId}/export/${format}${versionQuery}`, {
      method: 'GET',
      rawResponse: true,
    })
  );
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename\*?=([^;]+)/i);
  let filename = `BriefReady_Export.${format}`;
  if (match) {
    filename = decodeURIComponent(match[1].replace(/^UTF-8''/i, '').replace(/["']/g, '').trim());
  }
  return { blob, filename };
}

export function listIntegrations() {
  return apiRequest('/api/integrations', { method: 'GET' });
}

export function createIntegration({ provider, displayName, siteUrl, accountEmail, apiToken }) {
  return apiRequest('/api/integrations', {
    method: 'POST',
    body: { provider, displayName, siteUrl, accountEmail, apiToken },
  });
}

export function deleteIntegration(connectionId) {
  return apiRequest(`/api/integrations/${connectionId}`, { method: 'DELETE' });
}

export function testIntegration(connectionId) {
  return apiRequest(`/api/integrations/${connectionId}/test`, { method: 'POST' });
}

export function listIntegrationTargets(connectionId) {
  return apiRequest(`/api/integrations/${connectionId}/targets`, { method: 'GET' });
}

export function listProjectIssueMappings(projectId) {
  return withProjectSyncRetry(projectId, () =>
    apiRequest(`/api/projects/${projectId}/integrations/mappings`, { method: 'GET' })
  );
}

export function exportRequirementsToTracker(projectId, { connectionId, targetKey, projectVersionNumber, requirementKeys, issueType }) {
  return withProjectSyncRetry(projectId, () =>
    apiRequest(`/api/projects/${projectId}/integrations/export`, {
      method: 'POST',
      body: { connectionId, targetKey, projectVersionNumber, requirementKeys, issueType },
    })
  );
}
