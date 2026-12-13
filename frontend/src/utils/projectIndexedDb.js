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

function sanitizeScopeRecord(key, candidate) {
  if (!candidate || typeof candidate !== 'object' || typeof candidate.projects !== 'object' || candidate.projects === null) {
    return { scopeKey: key, projects: {} };
  }
  const cleanProjects = {};
  for (const [id, entry] of Object.entries(candidate.projects)) {
    if (entry && typeof entry === 'object' && entry.project && typeof entry.project === 'object') {
      cleanProjects[id] = entry;
    }
  }
  return { scopeKey: key, projects: cleanProjects };
}

async function readScopeRecord(scopeKey) {
  const key = scopeKey || 'default';
  const db = await openWorkspaceDb();
  if (!db) {
    return sanitizeScopeRecord(key, memoryFallback.get(key));
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(sanitizeScopeRecord(key, req.result));
      req.onerror = () => resolve(sanitizeScopeRecord(key, memoryFallback.get(key)));
    } catch {
      resolve(sanitizeScopeRecord(key, memoryFallback.get(key)));
    }
  });
}

async function updateScopeRecord(scopeKey, mutator) {
  const key = scopeKey || 'default';
  const db = await openWorkspaceDb();
  if (!db) {
    const current = sanitizeScopeRecord(key, memoryFallback.get(key));
    const cloned = { scopeKey: key, projects: { ...current.projects } };
    mutator(cloned);
    memoryFallback.set(key, cloned);
    return cloned;
  }
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(key);
      let nextRecord = null;
      let settled = false;
      const failOnce = (message) => {
        if (settled) return;
        settled = true;
        reject(new Error(message));
      };
      getReq.onsuccess = () => {
        try {
          const current = sanitizeScopeRecord(key, getReq.result);
          nextRecord = { scopeKey: key, projects: { ...current.projects } };
          mutator(nextRecord);
          store.put(nextRecord);
        } catch (innerErr) {
          try {
            tx.abort();
          } catch {
            // ignore abort error cleanly
          }
          const msg =
            innerErr?.name === 'QuotaExceededError'
              ? 'Browser storage quota is full. Delete old browser projects or free disk space before saving.'
              : innerErr?.message || 'Failed to write project snapshot to browser storage.';
          failOnce(msg);
        }
      };
      getReq.onerror = () => {
        failOnce('Browser storage (IndexedDB) read failed before saving.');
      };
      tx.oncomplete = () => {
        if (settled) return;
        settled = true;
        if (nextRecord) {
          memoryFallback.set(key, nextRecord);
        }
        resolve(nextRecord);
      };
      tx.onerror = () => {
        const errName = tx.error?.name || '';
        const msg = errName === 'QuotaExceededError'
          ? 'Browser storage quota is full. Delete old browser projects or free disk space before saving.'
          : 'Browser storage (IndexedDB) could not commit this save transaction.';
        failOnce(msg);
      };
      tx.onabort = () => {
        failOnce('Browser storage transaction was aborted before committing.');
      };
    } catch (err) {
      reject(new Error(err?.message || 'Failed to write project snapshot to browser storage.'));
    }
  });
}

export function buildScopeKey(user) {
  if (!user) return 'anonymous';
  return `user:${(user.email || user.id || 'default').toLowerCase()}`;
}

export async function saveProjectSnapshotToIndexedDb(scopeKey, detail) {
  if (!detail?.project?.id) return;
  await updateScopeRecord(scopeKey, (record) => {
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
  });
}

export async function saveVersionDetailToIndexedDb(scopeKey, projectId, versionDetail) {
  if (!projectId || !versionDetail?.versionNumber) return;
  await updateScopeRecord(scopeKey, (record) => {
    const existing = record.projects[projectId];
    if (!existing) return;
    record.projects[projectId] = {
      ...existing,
      versionDetails: {
        ...(existing.versionDetails || {}),
        [String(versionDetail.versionNumber)]: versionDetail,
      },
    };
  });
}

export async function updateProjectMetaInIndexedDb(scopeKey, projectSummary) {
  if (!projectSummary?.id) return;
  await updateScopeRecord(scopeKey, (record) => {
    if (record.projects[projectSummary.id]) {
      record.projects[projectSummary.id] = {
        ...record.projects[projectSummary.id],
        project: projectSummary,
      };
    }
  });
}

export async function deleteProjectFromIndexedDb(scopeKey, projectId) {
  if (!projectId) return;
  await updateScopeRecord(scopeKey, (record) => {
    delete record.projects[projectId];
  });
}

export async function clearScopeIndexedDb(scopeKey) {
  await updateScopeRecord(scopeKey, (record) => {
    record.projects = {};
  });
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
