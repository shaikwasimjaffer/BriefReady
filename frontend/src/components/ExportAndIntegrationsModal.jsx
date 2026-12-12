import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileDown,
  FileText,
  Key,
  Loader2,
  PlugZap,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  createIntegration,
  deleteIntegration,
  downloadProjectDocument,
  exportRequirementsToTracker,
  listIntegrations,
  listIntegrationTargets,
  listProjectIssueMappings,
  testIntegration,
} from '../api/exportIntegrationClient';

export default function ExportAndIntegrationsModal({
  open,
  initialTab = 'documents',
  onClose,
  project,
  analysis,
  onRequireSaveProject,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [downloadingFormat, setDownloadingFormat] = useState('');
  const [docStatus, setDocStatus] = useState('');

  const [connections, setConnections] = useState([]);
  const [mappings, setMappings] = useState([]);
  const [selectedConnId, setSelectedConnId] = useState('');
  const [targets, setTargets] = useState([]);
  const [selectedTargetKey, setSelectedTargetKey] = useState('');
  const [selectedReqKeys, setSelectedReqKeys] = useState(() =>
    (analysis?.requirements || [])
      .map((r, idx) => ({ r, key: `req-${idx}` }))
      .filter(
        ({ r }) =>
          r.classification === 'CONFIRMED' &&
          (r.sourceEvidence?.verificationStatus === 'VERIFIED' ||
            r.sourceEvidence?.verificationStatus === 'POSITION_CORRECTED' ||
            r._reviewed)
      )
      .map(({ key }) => key)
  );
  const [issueType, setIssueType] = useState('Task');

  const [provider, setProvider] = useState('JIRA');
  const [displayName, setDisplayName] = useState('');
  const [siteUrl, setSiteUrl] = useState('');
  const [accountEmail, setAccountEmail] = useState('');
  const [apiToken, setApiToken] = useState('');

  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [exportResponse, setExportResponse] = useState(null);

  const projectId = project?.id || null;

  const loadIntegrationState = useCallback(async () => {
    try {
      const conns = await listIntegrations();
      setConnections(conns);
      if (conns.length > 0) {
        setSelectedConnId((prev) => prev || conns[0].id);
      }
      if (projectId) {
        const maps = await listProjectIssueMappings(projectId);
        setMappings(maps);
      }
    } catch (err) {
      setError(err.message || 'Failed to load integrations.');
    }
  }, [projectId]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    (async () => {
      try {
        const conns = await listIntegrations();
        if (!active) return;
        setConnections(conns);
        if (conns.length > 0) {
          setSelectedConnId((prev) => prev || conns[0].id);
        }
        if (projectId) {
          const maps = await listProjectIssueMappings(projectId);
          if (!active) return;
          setMappings(maps);
        }
      } catch (err) {
        if (active) setError(err.message || 'Failed to load integrations.');
      }
    })();
    return () => {
      active = false;
    };
  }, [open, projectId]);

  if (!open) {
    return null;
  }

  const handleDownload = async (format) => {
    setError('');
    setDocStatus('');
    if (!project?.id) {
      onRequireSaveProject?.();
      return;
    }
    setDownloadingFormat(format);
    try {
      const { blob, filename } = await downloadProjectDocument(
        project.id,
        format,
        project.currentVersionNumber
      );
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      setDocStatus(`Downloaded ${filename}.`);
    } catch (err) {
      setError(err.message || `Failed to export ${format.toUpperCase()} document.`);
    } finally {
      setDownloadingFormat('');
    }
  };

  const handleCreateConnection = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMessage('');
    setBusy('create-conn');
    try {
      const created = await createIntegration({
        provider,
        displayName,
        siteUrl: provider === 'JIRA' ? siteUrl : '',
        accountEmail: provider === 'JIRA' ? accountEmail : '',
        apiToken,
      });
      setDisplayName('');
      setSiteUrl('');
      setAccountEmail('');
      setApiToken('');
      setSelectedConnId(created.id);
      setStatusMessage(`Saved encrypted ${created.provider} connection (${created.secretHint}).`);
      await loadIntegrationState();
    } catch (err) {
      setError(err.message || 'Could not save integration connection.');
    } finally {
      setBusy('');
    }
  };

  const handleTestConnection = async () => {
    if (!selectedConnId) return;
    setError('');
    setStatusMessage('');
    setBusy('test-conn');
    try {
      const res = await testIntegration(selectedConnId);
      setStatusMessage(res.message);
      const loadedTargets = await listIntegrationTargets(selectedConnId);
      setTargets(loadedTargets);
      if (loadedTargets.length > 0) {
        setSelectedTargetKey(loadedTargets[0].key);
      }
    } catch (err) {
      setError(err.message || 'Connection verification failed.');
    } finally {
      setBusy('');
    }
  };

  const handleLoadTargets = async (connId) => {
    if (!connId) return;
    setError('');
    setBusy('targets');
    try {
      const list = await listIntegrationTargets(connId);
      setTargets(list);
      if (list.length > 0) {
        setSelectedTargetKey(list[0].key);
      }
    } catch (err) {
      setError(err.message || 'Failed to fetch Jira projects or Linear teams.');
    } finally {
      setBusy('');
    }
  };

  const handleDeleteConnection = async (connId) => {
    setError('');
    await deleteIntegration(connId);
    if (selectedConnId === connId) {
      setSelectedConnId('');
      setTargets([]);
    }
    await loadIntegrationState();
  };

  const handleExportIssues = async (e) => {
    e.preventDefault();
    setError('');
    if (!project?.id) {
      onRequireSaveProject?.();
      return;
    }
    if (!selectedConnId || !selectedTargetKey || selectedReqKeys.length === 0) {
      setError('Select an integration, a Jira project / Linear team, and at least one confirmed requirement.');
      return;
    }
    setBusy('export');
    try {
      const res = await exportRequirementsToTracker(project.id, {
        connectionId: selectedConnId,
        targetKey: selectedTargetKey,
        projectVersionNumber: project.currentVersionNumber,
        requirementKeys: selectedReqKeys,
        issueType,
      });
      setExportResponse(res);
      setMappings(res.mappings || []);
    } catch (err) {
      setError(err.message || 'Issue export failed.');
    } finally {
      setBusy('');
    }
  };

  const toggleReqKey = (key) => {
    setSelectedReqKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#202939]/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-integrations-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
          <div className="flex items-center gap-2">
            <FileDown className="h-4 w-4 text-[#4F4EC0]" aria-hidden="true" />
            <div>
              <h2 id="export-integrations-title" className="text-base font-semibold text-[#202939]">
                Professional Export &amp; PM Integrations
              </h2>
              <p className="text-xs text-[#596579]">
                Real PDF / DOCX documents and AES-256-GCM Jira Cloud / Linear issue export
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export and integrations dialog"
            className="rounded-lg p-1.5 text-[#596579] hover:bg-[#F7F8FC] hover:text-[#202939]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="border-b border-[#E5E7EB] bg-[#F7F8FC] px-5 py-2 flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('documents')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'documents' ? 'bg-white text-[#4F4EC0] shadow-2xs' : 'text-[#596579] hover:text-[#202939]'
            }`}
          >
            PDF &amp; DOCX Documents
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('integrations')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'integrations' ? 'bg-white text-[#4F4EC0] shadow-2xs' : 'text-[#596579] hover:text-[#202939]'
            }`}
          >
            Jira &amp; Linear Issue Export
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {error && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {error}
            </p>
          )}
          {statusMessage && (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              {statusMessage}
            </p>
          )}

          {activeTab === 'documents' ? (
            <div className="space-y-4">
              {!project?.id && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
                  Save this analysis as a persistent project first to download versioned PDF and DOCX handoff files.
                  <button
                    type="button"
                    onClick={onRequireSaveProject}
                    className="ml-2 font-semibold underline"
                  >
                    Save Project Now
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E5E7EB] p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-[#4F4EC0]" />
                    <div>
                      <h3 className="text-sm font-semibold text-[#202939]">PDF Specification Export</h3>
                      <p className="text-[11px] text-[#596579]">Apache PDFBox multi-page specification</p>
                    </div>
                  </div>
                  <p className="text-xs text-[#475467]">
                    Includes preserved client message, verified quotes, priorities, deliverables, and all 15 brief sections.
                  </p>
                  <button
                    type="button"
                    disabled={downloadingFormat === 'pdf'}
                    onClick={() => handleDownload('pdf')}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#5B5AC7] px-3 py-2 text-xs font-semibold text-white hover:bg-[#4F4EC0] disabled:opacity-60"
                  >
                    {downloadingFormat === 'pdf' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
                    Download PDF (.pdf)
                  </button>
                </div>

                <div className="rounded-xl border border-[#E5E7EB] p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-emerald-700" />
                    <div>
                      <h3 className="text-sm font-semibold text-[#202939]">Editable Word Export</h3>
                      <p className="text-[11px] text-[#596579]">Apache POI XWPF structured document</p>
                    </div>
                  </div>
                  <p className="text-xs text-[#475467]">
                    Produces clean styled headings, requirement tables, deliverables, and brief sections ready for stakeholder editing.
                  </p>
                  <button
                    type="button"
                    disabled={downloadingFormat === 'docx'}
                    onClick={() => handleDownload('docx')}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#202939] px-3 py-2 text-xs font-semibold text-white hover:bg-[#111827] disabled:opacity-60"
                  >
                    {downloadingFormat === 'docx' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
                    Download Word (.docx)
                  </button>
                </div>
              </div>

              {docStatus && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" />
                  {docStatus}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              <form onSubmit={handleCreateConnection} className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FC] p-4 space-y-3">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#4F4EC0]">
                  <Key className="h-3.5 w-3.5" />
                  Connect Jira Cloud or Linear (Encrypted At Rest)
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#202939]">Provider</label>
                    <select
                      value={provider}
                      onChange={(e) => setProvider(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="JIRA">Atlassian Jira Cloud (REST API v3)</option>
                      <option value="LINEAR">Linear (GraphQL API)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#202939]">Connection Label</label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g., Studio Jira / Engineering Linear"
                      className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                {provider === 'JIRA' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#202939]">Jira Site URL</label>
                      <input
                        type="url"
                        value={siteUrl}
                        onChange={(e) => setSiteUrl(e.target.value)}
                        placeholder="https://your-team.atlassian.net"
                        className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#202939]">Atlassian Account Email</label>
                      <input
                        type="email"
                        value={accountEmail}
                        onChange={(e) => setAccountEmail(e.target.value)}
                        placeholder="dev@company.com"
                        className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#202939]">
                    {provider === 'JIRA' ? 'Jira API Token' : 'Linear Personal API Key'}
                  </label>
                  <input
                    type="password"
                    value={apiToken}
                    onChange={(e) => setApiToken(e.target.value)}
                    placeholder="Token is AES-256-GCM encrypted and never returned in API responses"
                    className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy === 'create-conn'}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#202939] px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  <PlugZap className="h-3.5 w-3.5" />
                  {busy === 'create-conn' ? 'Encrypting & Saving...' : 'Save Encrypted Connection'}
                </button>
              </form>

              <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#596579]">
                  Saved Connections ({connections.length})
                </h3>
                {connections.length === 0 ? (
                  <p className="text-xs text-[#596579]">No connections configured yet.</p>
                ) : (
                  <div className="space-y-2">
                    {connections.map((c) => (
                      <div
                        key={c.id}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-xs ${
                          selectedConnId === c.id ? 'border-[#5B5AC7] bg-[#F5F6FF]/50' : 'border-[#E5E7EB]'
                        }`}
                      >
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="radio"
                            name="selectedConnection"
                            checked={selectedConnId === c.id}
                            onChange={() => setSelectedConnId(c.id)}
                          />
                          <div>
                            <p className="font-semibold text-[#202939]">
                              {c.displayName} ({c.provider})
                            </p>
                            <p className="text-[11px] text-[#596579]">
                              {c.siteUrl ? `${c.siteUrl} • ` : ''}Secret {c.secretHint}
                            </p>
                          </div>
                        </label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedConnId(c.id);
                              handleTestConnection();
                            }}
                            disabled={busy === 'test-conn'}
                            className="rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium"
                          >
                            Test &amp; Load Targets
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLoadTargets(c.id)}
                            disabled={busy === 'targets'}
                            className="rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium"
                          >
                            Fetch Targets
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteConnection(c.id)}
                            aria-label={`Delete integration ${c.displayName}`}
                            className="rounded-md p-1 text-[#596579] hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {analysis && project?.id && (
                <form onSubmit={handleExportIssues} className="rounded-xl border border-[#E5E7EB] p-4 space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#202939]">
                    Selective Issue Export (Confirmed &amp; Verified Requirements)
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#202939]">Target Project / Team</label>
                      {targets.length > 0 ? (
                        <select
                          value={selectedTargetKey}
                          onChange={(e) => setSelectedTargetKey(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs"
                        >
                          {targets.map((t) => (
                            <option key={t.id} value={t.key}>
                              {t.name} ({t.key})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={selectedTargetKey}
                          onChange={(e) => setSelectedTargetKey(e.target.value)}
                          placeholder="Fetch targets above or enter Jira Key / Linear Team ID"
                          className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-xs"
                        />
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#202939]">Jira Issue Type</label>
                      <input
                        type="text"
                        value={issueType}
                        onChange={(e) => setIssueType(e.target.value)}
                        placeholder="Task"
                        className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>

                  <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border border-[#E5E7EB] bg-[#F7F8FC] p-2.5">
                    {(analysis.requirements || []).map((req, idx) => {
                      const key = `req-${idx}`;
                      const eligible =
                        req.classification === 'CONFIRMED' &&
                        (req.sourceEvidence?.verificationStatus === 'VERIFIED' ||
                          req.sourceEvidence?.verificationStatus === 'POSITION_CORRECTED' ||
                          req._reviewed);
                      const mapped = mappings.find(
                        (m) => m.requirementKey === key && (!selectedTargetKey || m.externalProjectOrTeamKey === selectedTargetKey)
                      );
                      return (
                        <label
                          key={key}
                          className={`flex items-start justify-between gap-2 rounded-md border bg-white px-2.5 py-1.5 text-xs ${
                            !eligible ? 'opacity-60' : ''
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            <input
                              type="checkbox"
                              disabled={!eligible}
                              checked={selectedReqKeys.includes(key)}
                              onChange={() => toggleReqKey(key)}
                              className="mt-0.5"
                            />
                            <span>
                              <strong className="text-[#202939]">[{req.classification}]</strong> {req.requirement}
                            </span>
                          </div>
                          {mapped && (
                            <a
                              href={mapped.externalIssueUrl || '#'}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex shrink-0 items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800"
                            >
                              {mapped.externalIssueKey}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </label>
                      );
                    })}
                  </div>

                  <button
                    type="submit"
                    disabled={busy === 'export'}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#5B5AC7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4F4EC0]"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {busy === 'export' ? 'Exporting Issues...' : 'Export Selected Confirmed Requirements'}
                  </button>

                  {exportResponse && (
                    <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FC] p-3 text-xs space-y-1">
                      <p className="font-semibold text-[#202939]">
                        Created: {exportResponse.createdCount} | Already Exported: {exportResponse.skippedAlreadyExportedCount} |
                        Skipped Unconfirmed: {exportResponse.skippedInvalidCount} | Failed: {exportResponse.failedCount}
                      </p>
                      {(exportResponse.results || []).map((item) => (
                        <p key={item.requirementKey} className="text-[#475467]">
                          <strong>{item.status}</strong> — {item.requirementTitle}: {item.message}
                        </p>
                      ))}
                    </div>
                  )}
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
