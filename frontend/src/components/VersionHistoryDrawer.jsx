import { useState } from 'react';
import { GitCompare, History, RotateCcw, X } from 'lucide-react';
import { formatUtcTimestamp } from '../utils/formatters';

export default function VersionHistoryDrawer({
  open,
  onClose,
  project,
  versions,
  currentVersionNumber,
  onSelectVersion,
  onRestoreVersion,
  onCompareVersions,
}) {
  const [leftVer, setLeftVer] = useState('');
  const [rightVer, setRightVer] = useState('');
  const [diffResult, setDiffResult] = useState(null);
  const [comparing, setComparing] = useState(false);
  const [restoringVer, setRestoringVer] = useState(null);
  const [error, setError] = useState('');

  if (!open || !project) {
    return null;
  }

  const handleCompare = async (e) => {
    e.preventDefault();
    setError('');
    if (!leftVer || !rightVer || leftVer === rightVer) {
      setError('Select two different version numbers to compare.');
      return;
    }
    setComparing(true);
    try {
      const diff = await onCompareVersions(project.id, Number(leftVer), Number(rightVer));
      setDiffResult(diff);
    } catch (err) {
      setError(err.message || 'Could not compare selected versions.');
    } finally {
      setComparing(false);
    }
  };

  const handleRestore = async (verNumber) => {
    setError('');
    setRestoringVer(verNumber);
    try {
      await onRestoreVersion(project.id, verNumber);
    } catch (err) {
      setError(err.message || 'Failed to restore version.');
    } finally {
      setRestoringVer(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#111111]/35"
      role="dialog"
      aria-modal="true"
      aria-labelledby="version-history-title"
    >
      <div className="flex h-full w-full max-w-xl flex-col border-l border-[#D2D2CF] bg-[#FFFFFF] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E8E8E6] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <History className="h-4 w-4 text-[#111111]" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h2 id="version-history-title" className="text-sm font-medium text-[#111111]">
                Version History — {project.title}
              </h2>
              <p className="text-xs text-[#555555]">
                Saved project versions stored in this browser
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close version history drawer"
            className="rounded p-1.5 text-[#666666] hover:bg-[#F4F4F2] hover:text-[#111111]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {versions && versions.length >= 2 && (
            <form onSubmit={handleCompare} className="space-y-3 rounded-lg border border-[#E8E8E6] bg-[#FAFAFA] p-4">
              <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#555555]">
                <GitCompare className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.75} aria-hidden="true" />
                Compare Two Versions
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <select
                  value={leftVer}
                  onChange={(e) => setLeftVer(e.target.value)}
                  aria-label="Base version to compare"
                  className="rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#111111]"
                >
                  <option value="">Base version...</option>
                  {versions.map((v) => (
                    <option key={v.id} value={v.versionNumber}>
                      v{v.versionNumber} — {v.changeSummary}
                    </option>
                  ))}
                </select>
                <select
                  value={rightVer}
                  onChange={(e) => setRightVer(e.target.value)}
                  aria-label="Target version to compare"
                  className="rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#111111]"
                >
                  <option value="">Target version...</option>
                  {versions.map((v) => (
                    <option key={v.id} value={v.versionNumber}>
                      v{v.versionNumber} — {v.changeSummary}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={comparing}
                className="w-full rounded bg-[#111111] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] transition hover:bg-[#292929]"
              >
                {comparing ? 'Comparing...' : 'Compare Versions'}
              </button>

              {diffResult && (
                <div className="space-y-2.5 rounded border border-[#E8E8E6] bg-[#FFFFFF] p-3 text-xs">
                  <p className="font-mono font-medium text-[#111111]">
                    Diff: v{diffResult.leftVersion.versionNumber} &rarr; v{diffResult.rightVersion.versionNumber}
                  </p>
                  <div className="grid grid-cols-1 gap-3 border-t border-[#E8E8E6] pt-2.5 md:grid-cols-2">
                    <div>
                      <p className="font-mono text-[10px] uppercase text-[#666666]">
                        Base (v{diffResult.leftVersion.versionNumber})
                      </p>
                      <p className="mt-0.5 text-[#555555]">
                        {diffResult.removedRequirements.length > 0
                          ? `- Removed: ${diffResult.removedRequirements.join('; ')}`
                          : 'No removed requirements.'}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] uppercase text-[#666666]">
                        Target (v{diffResult.rightVersion.versionNumber})
                      </p>
                      <p className="mt-0.5 text-[#111111]">
                        {diffResult.addedRequirements.length > 0
                          ? `+ Added: ${diffResult.addedRequirements.join('; ')}`
                          : 'No added requirements.'}
                      </p>
                    </div>
                  </div>
                  <p className="text-[#555555]">
                    Changed brief sections:{' '}
                    {diffResult.changedBriefFields.length > 0
                      ? diffResult.changedBriefFields.join(', ')
                      : 'None'}
                  </p>
                  {diffResult.changedClassifications.length > 0 && (
                    <p className="text-[#111111]">
                      Classifications changed: {diffResult.changedClassifications.join('; ')}
                    </p>
                  )}
                  <p className="font-mono text-[11px] text-[#666666]">
                    Deliverables delta: {diffResult.deliverableCountDelta >= 0 ? '+' : ''}
                    {diffResult.deliverableCountDelta} | Questions delta:{' '}
                    {diffResult.questionCountDelta >= 0 ? '+' : ''}
                    {diffResult.questionCountDelta}
                  </p>
                </div>
              )}
            </form>
          )}

          {error && (
            <p className="rounded border border-[#D2D2CF] bg-[#F4F4F2] px-3 py-2 text-xs text-[#111111]">{error}</p>
          )}

          <div className="relative space-y-3 border-l border-[#E8E8E6] pl-4">
            {(versions || []).map((v) => {
              const isCurrent = v.versionNumber === currentVersionNumber;
              return (
                <div
                  key={v.id}
                  className={`relative rounded-lg border p-3.5 ${
                    isCurrent ? 'border-[#111111] bg-[#FAFAFA]' : 'border-[#E8E8E6] bg-[#FFFFFF]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[21px] top-4 h-2.5 w-2.5 rounded-full border ${
                      isCurrent ? 'border-[#111111] bg-[#111111]' : 'border-[#D2D2CF] bg-[#FFFFFF]'
                    }`}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#111111] px-2 py-0.5 font-mono text-[11px] font-medium text-[#FFFFFF]">
                      v{v.versionNumber}
                    </span>
                    {isCurrent && (
                      <span className="rounded border border-[#D2D2CF] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[10px] font-medium text-[#111111]">
                        Current Version
                      </span>
                    )}
                    <span className="font-mono text-[11px] text-[#666666]">
                      {formatUtcTimestamp(v.createdAt)} &bull; {v.contentHash?.slice(0, 10)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-[#111111]">{v.changeSummary}</p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectVersion(project.id, v.versionNumber)}
                      className="rounded border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#111111] hover:border-[#111111]"
                    >
                      Inspect in Workspace
                    </button>
                    {!isCurrent && (
                      <button
                        type="button"
                        disabled={restoringVer === v.versionNumber}
                        onClick={() => handleRestore(v.versionNumber)}
                        className="inline-flex items-center gap-1 rounded border border-[#111111] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#111111] transition hover:bg-[#111111] hover:text-[#FFFFFF]"
                      >
                        <RotateCcw className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                        {restoringVer === v.versionNumber ? 'Restoring...' : 'Restore as New Version'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
