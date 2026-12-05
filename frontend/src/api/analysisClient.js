const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

export const MAX_REQUEST_LENGTH = 10000;

export const PROJECT_TYPE_OPTIONS = [
  { value: 'AUTO_DETECT', label: 'Auto-detect' },
  { value: 'WEBSITE_WEB_APP', label: 'Website / Web Application' },
  { value: 'MOBILE_APP', label: 'Mobile Application' },
  { value: 'API_BACKEND_SERVICE', label: 'API / Backend Service' },
];

export const SAMPLE_CLIENT_REQUEST =
  'Hi! We need a modern website built quickly for our neighborhood dental clinic. ' +
  'Patients should be able to book appointments online and see our services and team. ' +
  'It needs to be mobile-friendly and easy to use. Let me know what you need from us!';

/**
 * Submits the exact client request (unmodified) to POST /api/analysis.
 */
export async function analyzeRequest({ rawText, projectType }) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/analysis`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ rawText, projectType }),
    });
  } catch {
    throw new Error(
      'Unable to reach the BriefReady backend server. Check that the API is running and accessible.'
    );
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const fieldMsg =
      payload?.fieldErrors && payload.fieldErrors.length > 0
        ? payload.fieldErrors.map((f) => `${f.field}: ${f.message}`).join(' ')
        : '';
    const message =
      [payload?.message, fieldMsg].filter(Boolean).join(' ') ||
      `Analysis failed with HTTP ${response.status}.`;
    throw new Error(message);
  }

  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.requirements) || !payload.brief) {
    throw new Error('The server returned an unexpected analysis payload.');
  }

  return payload;
}
