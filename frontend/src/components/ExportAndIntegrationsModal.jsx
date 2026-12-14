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
            r.editReviewed ||
            r.reviewed ||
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
    if (downloadingFormat) return;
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
      setDocStatus(`Document ready — downloaded ${filename}.`);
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

  const handleTestConnection = async (connIdOverride) => {
    const targetConnId = typeof connIdOverride === 'string' ? connIdOverride : selectedConnId;
    if (!targetConnId || busy) return;
    setError('');
    setStatusMessage('');
    setBusy('test-conn');
    try {
      const res = await testIntegration(targetConnId);
      setStatusMessage(res.message);
      const loadedTargets = await listIntegrationTargets(targetConnId);
      setTargets(loadedTargets);
      setSelectedTargetKey(loadedTargets.length > 0 ? loadedTargets[0].key : '');
    } catch (err) {
      setError(err.message || 'Connection verification failed.');
    } finally {
      setBusy('');
    }
  };

  const handleLoadTargets = async (connId) => {
    if (!connId || busy) return;
    setError('');
    setSelectedConnId(connId);
    setBusy('targets');
    try {
      const list = await listIntegrationTargets(connId);
      setTargets(list);
      setSelectedTargetKey(list.length > 0 ? list[0].key : '');
    } catch (err) {
      setError(err.message || 'Failed to fetch Jira projects or Linear teams.');
    } finally {
      setBusy('');
    }
  };

  const handleDeleteConnection = async (connId) => {
    if (busy) return;
    setError('');
    setStatusMessage('');
    setBusy(`del:${connId}`);
    try {
      await deleteIntegration(connId);
      if (selectedConnId === connId) {
        setSelectedConnId('');
        setTargets([]);
        setSelectedTargetKey('');
      }
      setStatusMessage('Removed integration connection.');
      await loadIntegrationState();
    } catch (err) {
      setError(err.message || 'Failed to remove integration connection.');
    } finally {
      setBusy('');
    }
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/40 p-4 "
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-integrations-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-[#E8E8E6] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E8E8E6] px-5 py-4">
          <div className="flex items-center gap-2">
            <FileDown className="h-4 w-4 text-[#111111]" aria-hidden="true" />
            <div>
              <h2 id="export-integrations-title" className="text-base font-semibold text-[#111111]">
                Export Brief &amp; Project Integrations
              </h2>
              <p className="text-xs text-[#666666]">
                Download client-ready PDF/DOCX documents or create issues in Jira and Linear
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export and integrations dialog"
            className="rounded-lg p-1.5 text-[#666666] hover:bg-[#FAFAFA] hover:text-[#111111]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="border-b border-[#E8E8E6] bg-[#FAFAFA] px-5 py-2 flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('documents')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'documents' ? 'bg-white text-[#111111] shadow-2xs' : 'text-[#666666] hover:text-[#111111]'
            }`}
          >
            PDF &amp; DOCX Documents
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('integrations')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'integrations' ? 'bg-white text-[#111111] shadow-2xs' : 'text-[#666666] hover:text-[#111111]'
            }`}
          >
            Jira &amp; Linear Issue Export
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {error && (
            <p role="alert" className="rounded-lg border border-dashed border-[#666666] bg-[#FAFAFA] px-3 py-2 text-xs text-[#111111]">
              {error}
            </p>
          )}
          {statusMessage && (
            <p className="rounded-lg border border-[#111111] bg-[#F4F4F2] px-3 py-2 text-xs text-[#111111]">
              {statusMessage}
            </p>
          )}

          {activeTab === 'documents' ? (
            <div className="space-y-4">
              {!project?.id && (
                <div className="rounded-xl border border-[#D2D2CF] bg-[#F4F4F2] p-4 text-xs text-[#111111]">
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
                <div className="rounded-xl border border-[#E8E8E6] p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-[#111111]" />
                    <div>
                      <h3 className="text-sm font-semibold text-[#111111]">PDF Brief</h3>
                      <p className="text-[11px] text-[#666666]">Ready to share with clients and stakeholders</p>
                    </div>
                  </div>
                  <p className="text-xs text-[#555555]">
                    Includes preserved client message, verified quotes, priorities, deliverables, and all 15 brief sections.
                  </p>
                  <button
                    type="button"
                    disabled={downloadingFormat === 'pdf'}
                    onClick={() => handleDownload('pdf')}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#111111] px-3 py-2 text-xs font-semibold text-white hover:bg-[#292929] disabled:opacity-60"
                  >
                    {downloadingFormat === 'pdf' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
                    Download PDF (.pdf)
                  </button>
                </div>

                <div className="rounded-xl border border-[#E8E8E6] p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-[#111111]" />
                    <div>
                      <h3 className="text-sm font-semibold text-[#111111]">Word Document (.docx)</h3>
                      <p className="text-[11px] text-[#666666]">Editable specification you can customize in Word</p>
                    </div>
                  </div>
                  <p className="text-xs text-[#555555]">
                    Produces clean styled headings, requirement tables, deliverables, and brief sections ready for stakeholder editing.
                  </p>
                  <button
                    type="button"
                    disabled={downloadingFormat === 'docx'}
                    onClick={() => handleDownload('docx')}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#111111] px-3 py-2 text-xs font-semibold text-white hover:bg-[#292929] disabled:opacity-60"
                  >
                    {downloadingFormat === 'docx' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
                    Download Word (.docx)
                  </button>
                </div>
              </div>

              {docStatus && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-[#111111]">
                  <CheckCircle2 className="h-4 w-4" />
                  {docStatus}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              <form onSubmit={handleCreateConnection} className="rounded-xl border border-[#E8E8E6] bg-[#FAFAFA] p-4 space-y-3">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#111111]">
                  <Key className="h-3.5 w-3.5" />
                  Connect Jira Cloud or Linear (Encrypted At Rest)
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#111111]">Provider</label>
                    <select
                      value={provider}
                      onChange={(e) => setProvider(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E8E8E6] bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="JIRA">Atlassian Jira Cloud (REST API v3)</option>
                      <option value="LINEAR">Linear (GraphQL API)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#111111]">Connection Label</label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g., Studio Jira / Engineering Linear"
                      className="mt-1 w-full rounded-lg border border-[#E8E8E6] bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                {provider === 'JIRA' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#111111]">Jira Site URL</label>
                      <input
                        type="url"
                        value={siteUrl}
                        onChange={(e) => setSiteUrl(e.target.value)}
                        placeholder="https://your-team.atlassian.net"
                        className="mt-1 w-full rounded-lg border border-[#E8E8E6] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#111111]">Atlassian Account Email</label>
                      <input
                        type="email"
                        value={accountEmail}
                        onChange={(e) => setAccountEmail(e.target.value)}
                        placeholder="dev@company.com"
                        className="mt-1 w-full rounded-lg border border-[#E8E8E6] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#111111]">
                    {provider === 'JIRA' ? 'Jira API Token' : 'Linear Personal API Key'}
                  </label>
                  <input
                    type="password"
                    value={apiToken}
                    onChange={(e) => setApiToken(e.target.value)}
                    placeholder="Token is AES-256-GCM encrypted and never returned in API responses"
                    className="mt-1 w-full rounded-lg border border-[#E8E8E6] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy === 'create-conn'}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  <PlugZap className="h-3.5 w-3.5" />
                  {busy === 'create-conn' ? 'Encrypting & Saving...' : 'Save Encrypted Connection'}
                </button>
              </form>

              <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#666666]">
                  Saved Connections ({connections.length})
                </h3>
                {connections.length === 0 ? (
                  <p className="text-xs text-[#666666]">No connections configured yet.</p>
                ) : (
                  <div className="space-y-2">
                    {connections.map((c) => (
                      <div
                        key={c.id}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-xs ${
                          selectedConnId === c.id ? 'border-[#111111] bg-[#FAFAFA]/50' : 'border-[#E8E8E6]'
                        }`}
                      >
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="radio"
                            name="selectedConnection"
                            checked={selectedConnId === c.id}
                            onChange={() => {
                              setSelectedConnId(c.id);
                              setTargets([]);
                              setSelectedTargetKey('');
                            }}
                          />
                          <div>
                            <p className="font-semibold text-[#111111]">
                              {c.displayName} ({c.provider})
                            </p>
                            <p className="text-[11px] text-[#666666]">
                              {c.siteUrl ? `${c.siteUrl} • ` : ''}Secret {c.secretHint}
                            </p>
                          </div>
                        </label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedConnId(c.id);
                              handleTestConnection(c.id);
                            }}
                            disabled={Boolean(busy)}
                            className="rounded-md border border-[#E8E8E6] bg-white px-2.5 py-1 text-xs font-medium disabled:opacity-50"
                          >
                            Test &amp; Load Targets
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLoadTargets(c.id)}
                            disabled={Boolean(busy)}
                            className="rounded-md border border-[#E8E8E6] bg-white px-2.5 py-1 text-xs font-medium disabled:opacity-50"
                          >
                            Fetch Targets
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busy)}
                            onClick={() => handleDeleteConnection(c.id)}
                            aria-label={`Delete integration ${c.displayName}`}
                            className="rounded-md p-1 text-[#666666] hover:text-[#111111] disabled:opacity-50"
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
                <form onSubmit={handleExportIssues} className="rounded-xl border border-[#E8E8E6] p-4 space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111111]">
                    Selective Issue Export (Confirmed &amp; Verified Requirements)
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#111111]">Target Project / Team</label>
                      {targets.length > 0 ? (
                        <select
                          value={selectedTargetKey}
                          onChange={(e) => setSelectedTargetKey(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-[#E8E8E6] bg-white px-2.5 py-1.5 text-xs"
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
                          className="mt-1 w-full rounded-lg border border-[#E8E8E6] px-2.5 py-1.5 text-xs"
                        />
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#111111]">Jira Issue Type</label>
                      <input
                        type="text"
                        value={issueType}
                        onChange={(e) => setIssueType(e.target.value)}
                        placeholder="Task"
                        className="mt-1 w-full rounded-lg border border-[#E8E8E6] px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>

                  <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border border-[#E8E8E6] bg-[#FAFAFA] p-2.5">
                    {!(analysis.requirements || []).some(
                      (req) =>
                        req.classification === 'CONFIRMED' &&
                        (req.sourceEvidence?.verificationStatus === 'VERIFIED' ||
                          req.sourceEvidence?.verificationStatus === 'POSITION_CORRECTED' ||
                          req.editReviewed ||
                          req.reviewed ||
                          req._reviewed)
                    ) && (
                      <p className="rounded-md border border-dashed border-[#D2D2CF] bg-white px-3 py-2 text-xs text-[#555555]">
                        No verified or human-reviewed CONFIRMED requirements are currently eligible for issue export. Verify or mark confirmed requirements reviewed first.
                      </p>
                    )}
                    {(analysis.requirements || []).map((req, idx) => {
                      const key = `req-${idx}`;
                      const eligible =
                        req.classification === 'CONFIRMED' &&
                        (req.sourceEvidence?.verificationStatus === 'VERIFIED' ||
                          req.sourceEvidence?.verificationStatus === 'POSITION_CORRECTED' ||
                          req.editReviewed ||
                          req.reviewed ||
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
                              <strong className="text-[#111111]">[{req.classification}]</strong> {req.requirement}
                            </span>
                          </div>
                          {mapped && (
                            <a
                              href={mapped.externalIssueUrl || '#'}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex shrink-0 items-center gap-1 rounded bg-[#F4F4F2] px-2 py-0.5 text-[11px] font-semibold text-[#111111]"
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
                    disabled={busy === 'export' || selectedReqKeys.length === 0 || !selectedTargetKey.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-4 py-2 text-xs font-semibold text-white hover:bg-[#292929] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {busy === 'export' ? 'Exporting Issues...' : 'Export Selected Confirmed Requirements'}
                  </button>

                  {exportResponse && (
                    <div className="rounded-lg border border-[#E8E8E6] bg-[#FAFAFA] p-3 text-xs space-y-1">
                      <p className="font-semibold text-[#111111]">
                        Created: {exportResponse.createdCount} | Already Exported: {exportResponse.skippedAlreadyExportedCount} |
                        Skipped Unconfirmed: {exportResponse.skippedInvalidCount} | Failed: {exportResponse.failedCount}
                      </p>
                      {(exportResponse.results || []).map((item) => (
                        <p key={item.requirementKey} className="text-[#555555]">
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
