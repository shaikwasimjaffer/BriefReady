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
      className="fixed inset-0 z-50 flex justify-end bg-[#202939]/35 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="version-history-title"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[#E5E7EB] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[#4F4EC0]" aria-hidden="true" />
            <div>
              <h2 id="version-history-title" className="text-base font-semibold text-[#202939]">
                Version History — {project.title}
              </h2>
              <p className="text-xs text-[#596579]">
                Immutable snapshots preserved per save and restore
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close version history drawer"
            className="rounded-lg p-1.5 text-[#596579] hover:bg-[#F7F8FC] hover:text-[#202939]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {versions && versions.length >= 2 && (
            <form onSubmit={handleCompare} className="rounded-xl border border-[#E5E7EB] bg-[#F7F8FC] p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#202939]">
                <GitCompare className="h-3.5 w-3.5 text-[#4F4EC0]" aria-hidden="true" />
                Compare Two Versions
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={leftVer}
                  onChange={(e) => setLeftVer(e.target.value)}
                  aria-label="Base version to compare"
                  className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#202939]"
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
                  className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#202939]"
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
                className="w-full rounded-lg bg-[#5B5AC7] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#4F4EC0]"
              >
                {comparing ? 'Comparing...' : 'Compare Versions'}
              </button>

              {diffResult && (
                <div className="space-y-2 rounded-lg border border-[#E5E7EB] bg-white p-3 text-xs">
                  <p className="font-semibold text-[#202939]">
                    Diff: v{diffResult.leftVersion.versionNumber} → v{diffResult.rightVersion.versionNumber}
                  </p>
                  <p className="text-[#475467]">
                    Changed brief sections:{' '}
                    {diffResult.changedBriefFields.length > 0
                      ? diffResult.changedBriefFields.join(', ')
                      : 'None'}
                  </p>
                  {diffResult.addedRequirements.length > 0 && (
                    <p className="text-emerald-800">
                      + Added requirements: {diffResult.addedRequirements.join('; ')}
                    </p>
                  )}
                  {diffResult.removedRequirements.length > 0 && (
                    <p className="text-rose-800">
                      - Removed requirements: {diffResult.removedRequirements.join('; ')}
                    </p>
                  )}
                  {diffResult.changedClassifications.length > 0 && (
                    <p className="text-amber-800">
                      Classifications changed: {diffResult.changedClassifications.join('; ')}
                    </p>
                  )}
                  <p className="text-[#596579]">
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
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{error}</p>
          )}

          <div className="space-y-3">
            {(versions || []).map((v) => {
              const isCurrent = v.versionNumber === currentVersionNumber;
              return (
                <div
                  key={v.id}
                  className={`rounded-xl border p-4 ${
                    isCurrent ? 'border-[#5B5AC7] bg-[#F5F6FF]/60' : 'border-[#E5E7EB] bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-[#202939] px-2 py-0.5 text-xs font-semibold text-white">
                          v{v.versionNumber}
                        </span>
                        {isCurrent && (
                          <span className="rounded-md bg-[#F0F0FF] px-2 py-0.5 text-[11px] font-semibold text-[#4F4EC0]">
                            Current Version
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-[#202939]">{v.changeSummary}</p>
                      <p className="mt-0.5 text-[11px] text-[#596579]">
                        {formatUtcTimestamp(v.createdAt)} • Hash {v.contentHash?.slice(0, 10)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectVersion(project.id, v.versionNumber)}
                      className="rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#202939] hover:bg-[#F7F8FC]"
                    >
                      Inspect in Workspace
                    </button>
                    {!isCurrent && (
                      <button
                        type="button"
                        disabled={restoringVer === v.versionNumber}
                        onClick={() => handleRestore(v.versionNumber)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#7776D8]/40 bg-[#F0F0FF] px-2.5 py-1 text-xs font-semibold text-[#4F4EC0] hover:bg-[#E7E7FF]"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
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
