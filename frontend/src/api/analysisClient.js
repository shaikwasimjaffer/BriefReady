import { buildApiUrl } from './httpClient';

export const MAX_REQUEST_LENGTH = 10000;

export const PROJECT_TYPE_OPTIONS = [
  { value: 'AUTO_DETECT', label: 'Auto-detect' },
  { value: 'WEBSITE_WEB_APP', label: 'Website / Web Application' },
  { value: 'MOBILE_APP', label: 'Mobile Application' },
  { value: 'API_BACKEND_SERVICE', label: 'API / Backend Service' },
];

export const SAMPLE_CLIENT_REQUEST =
  'Hi! We need a modern website for our neighborhood dental clinic.\n\n' +
  'Patients should be able to book appointments online and learn about our services and team.\n\n' +
  'It should work well on mobile and feel easy to use. Let me know what you need from us!';

/**
 * Submits the exact client request (unmodified) to POST /api/analysis.
 */
export async function analyzeRequest({ rawText, projectType }) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 60000) : null;
  let response;
  try {
    response = await fetch(buildApiUrl('/api/analysis'), {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      signal: controller?.signal,
      body: JSON.stringify({ rawText, projectType }),
    });
  } catch (networkErr) {
    if (networkErr?.name === 'AbortError') {
      throw new Error(
        'Analysis timed out waiting for the server response. Your original request is preserved; please try again.',
        { cause: networkErr }
      );
    }
    throw new Error(
      'Unable to reach the BriefReady backend server. Check that the API is running and accessible.',
      { cause: networkErr }
    );
  } finally {
    if (timer) clearTimeout(timer);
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
