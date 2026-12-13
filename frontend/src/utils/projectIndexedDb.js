const DB_NAME = 'briefready_workspaces_v1';
const DB_VERSION = 1;
const STORE_NAME = 'user_workspaces';

const memoryFallback = new Map();

function hasIndexedDb() {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined' && window.indexedDB !== null;
}

function openWorkspaceDb() {
  if (!hasIndexedDb()) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'scopeKey' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readScopeRecord(scopeKey) {
  const key = scopeKey || 'default';
  const db = await openWorkspaceDb();
  if (!db) {
    return memoryFallback.get(key) || { scopeKey: key, projects: {} };
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result || { scopeKey: key, projects: {} });
      req.onerror = () => resolve({ scopeKey: key, projects: {} });
    } catch {
      resolve({ scopeKey: key, projects: {} });
    }
  });
}

async function writeScopeRecord(record) {
  const key = record?.scopeKey || 'default';
  memoryFallback.set(key, record);
  const db = await openWorkspaceDb();
  if (!db) {
    return;
  }
  await new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function buildScopeKey(user) {
  if (!user) return 'anonymous';
  return `user:${(user.email || user.id || 'default').toLowerCase()}`;
}

export async function saveProjectSnapshotToIndexedDb(scopeKey, detail) {
  if (!detail?.project?.id) return;
  const record = await readScopeRecord(scopeKey);
  const existing = record.projects[detail.project.id] || {
    project: detail.project,
    versions: [],
    versionDetails: {},
  };

  const versionDetails = { ...(existing.versionDetails || {}) };
  if (detail.currentVersion?.versionNumber) {
    versionDetails[String(detail.currentVersion.versionNumber)] = detail.currentVersion;
  }

  record.projects[detail.project.id] = {
    project: detail.project,
    currentVersion: detail.currentVersion || existing.currentVersion || null,
    versions: Array.isArray(detail.versions) ? detail.versions : existing.versions,
    versionDetails,
    savedAt: new Date().toISOString(),
  };
  await writeScopeRecord(record);
}

export async function saveVersionDetailToIndexedDb(scopeKey, projectId, versionDetail) {
  if (!projectId || !versionDetail?.versionNumber) return;
  const record = await readScopeRecord(scopeKey);
  const existing = record.projects[projectId];
  if (!existing) return;
  existing.versionDetails = {
    ...(existing.versionDetails || {}),
    [String(versionDetail.versionNumber)]: versionDetail,
  };
  await writeScopeRecord(record);
}

export async function updateProjectMetaInIndexedDb(scopeKey, projectSummary) {
  if (!projectSummary?.id) return;
  const record = await readScopeRecord(scopeKey);
  if (record.projects[projectSummary.id]) {
    record.projects[projectSummary.id].project = projectSummary;
    await writeScopeRecord(record);
  }
}

export async function deleteProjectFromIndexedDb(scopeKey, projectId) {
  if (!projectId) return;
  const record = await readScopeRecord(scopeKey);
  if (record.projects[projectId]) {
    delete record.projects[projectId];
    await writeScopeRecord(record);
  }
}

export async function clearScopeIndexedDb(scopeKey) {
  await writeScopeRecord({ scopeKey: scopeKey || 'default', projects: {} });
}

export async function listProjectsMergedFromIndexedDb(scopeKey, serverProjects = []) {
  const record = await readScopeRecord(scopeKey);
  const merged = new Map();

  for (const sp of serverProjects) {
    merged.set(sp.id, sp);
  }
  for (const [id, entry] of Object.entries(record.projects || {})) {
    if (!merged.has(id) && entry?.project) {
      merged.set(id, entry.project);
    }
  }

  return Array.from(merged.values()).sort((a, b) => {
    const da = Date.parse(a.updatedAt || 0);
    const db = Date.parse(b.updatedAt || 0);
    return db - da;
  });
}

export async function getProjectSnapshotFromIndexedDb(scopeKey, projectId) {
  const record = await readScopeRecord(scopeKey);
  return record.projects[projectId] || null;
}
