import { useEffect, useState } from 'react';
import { CheckCircle2, FolderOpen, MessageSquare, RefreshCw, Send, Users } from 'lucide-react';
import { formatUtcTimestamp } from '../utils/formatters';

export default function ClientReviewDashboardView({
  dashboard,
  isLoading,
  onRefresh,
  onOpenProject,
  onGetReviewDetail,
  onAddDeveloperComment,
  onRevokeReview,
}) {
  const [selectedReviewId, setSelectedReviewId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [reply, setReply] = useState('');
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    onRefresh();
  }, [onRefresh]);

  const handleSelectReview = async (reviewId) => {
    setSelectedReviewId(reviewId);
    const d = await onGetReviewDetail(reviewId);
    setDetail(d);
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!selectedReviewId || !reply.trim()) return;
    setPosting(true);
    try {
      await onAddDeveloperComment(selectedReviewId, reply.trim());
      setReply('');
      const d = await onGetReviewDetail(selectedReviewId);
      setDetail(d);
      await onRefresh();
    } finally {
      setPosting(false);
    }
  };

  const metrics = dashboard || {
    totalReviews: 0,
    activeReviews: 0,
    approvedCount: 0,
    changesRequestedCount: 0,
    rejectedCount: 0,
    pendingCount: 0,
    totalComments: 0,
    totalQuestionAnswers: 0,
    reviews: [],
  };

  return (
    <section aria-label="Developer client review dashboard" className="space-y-5">
      <div className="flex flex-col gap-3 rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-[#202939]">
            <Users className="h-5 w-5 text-[#4F4EC0]" aria-hidden="true" />
            Client Review &amp; Approval Dashboard
          </h2>
          <p className="mt-1 text-xs text-[#475467]">
            Live database summary of client approvals, change requests, clarification answers, and comments.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-medium text-[#202939] hover:bg-[#F7F8FC]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh Metrics
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-[#596579]">Approved Reqs</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{metrics.approvedCount}</p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-[#596579]">Changes Requested</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">{metrics.changesRequestedCount}</p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-[#596579]">Rejected / Pending</p>
          <p className="mt-1 text-2xl font-bold text-[#202939]">
            {metrics.rejectedCount} / {metrics.pendingCount}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-[#596579]">Answers / Comments</p>
          <p className="mt-1 text-2xl font-bold text-[#4F4EC0]">
            {metrics.totalQuestionAnswers} / {metrics.totalComments}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          {metrics.reviews.length === 0 ? (
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 text-center text-xs text-[#475467]">
              No client reviews created yet. Open any saved project and click <strong>Share Review</strong>.
            </div>
          ) : (
            metrics.reviews.map((rev) => (
              <div
                key={rev.id}
                className={`rounded-xl border bg-white p-4 shadow-2xs transition ${
                  selectedReviewId === rev.id ? 'border-[#5B5AC7] ring-2 ring-[#7776D8]/20' : 'border-[#E5E7EB]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#202939]">{rev.projectTitle}</p>
                    <p className="text-xs text-[#475467]">
                      {rev.label} • v{rev.versionNumber}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      rev.active ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
                    }`}
                  >
                    {rev.active ? 'Active' : rev.revokedAt ? 'Revoked' : 'Expired'}
                  </span>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-900">Approved: {rev.approvedCount}</span>
                  <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-900">Changes: {rev.changesRequestedCount}</span>
                  <span className="rounded bg-rose-50 px-2 py-0.5 text-rose-900">Rejected: {rev.rejectedCount}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-800">Pending: {rev.pendingCount}</span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectReview(rev.id)}
                    className="rounded-md bg-[#202939] px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    Inspect Feedback
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenProject(rev.projectId)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] px-2.5 py-1 text-xs text-[#202939]"
                  >
                    <FolderOpen className="h-3 w-3" />
                    Open Project
                  </button>
                  {rev.active && (
                    <button
                      type="button"
                      onClick={() => onRevokeReview(rev.id).then(onRefresh)}
                      className="rounded-md border border-rose-200 px-2.5 py-1 text-xs text-rose-800"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
          {!detail ? (
            <div className="flex h-full min-h-48 items-center justify-center text-center text-xs text-[#596579]">
              Select any client review card to inspect requirement decisions, answers, and reply chronologically.
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#202939]">
                  {detail.summary.projectTitle} — {detail.summary.label}
                </h3>
                <p className="text-[11px] text-[#596579]">Version v{detail.summary.versionNumber}</p>
              </div>

              <div className="space-y-2">
                <p className="flex items-center gap-1 text-xs font-semibold text-[#202939]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#4F4EC0]" />
                  Requirement Approvals
                </p>
                {detail.requirements.map((req) => (
                  <div key={req.requirementKey} className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FC] p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#202939]">{req.requirement}</span>
                      <span className="shrink-0 rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-[#4F4EC0]">
                        {req.approvalStatus}
                      </span>
                    </div>
                    {req.decisionNote && (
                      <p className="mt-1 text-[11px] text-[#475467]">
                        Note ({req.actorName}): {req.decisionNote}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <p className="flex items-center gap-1 text-xs font-semibold text-[#202939]">
                  <MessageSquare className="h-3.5 w-3.5 text-[#4F4EC0]" />
                  Chronological Thread ({detail.comments.length})
                </p>
                <div className="max-h-56 space-y-2 overflow-y-auto">
                  {detail.comments.map((c) => (
                    <div key={c.id} className="rounded-lg border border-[#E5E7EB] p-2.5 text-xs">
                      <div className="flex justify-between text-[11px] text-[#596579]">
                        <strong className="text-[#202939]">
                          {c.authorName} ({c.authorType})
                        </strong>
                        <span>{formatUtcTimestamp(c.createdAt)}</span>
                      </div>
                      <p className="mt-1 text-[#202939]">{c.body}</p>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleReply} className="flex gap-2">
                  <input
                    type="text"
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder="Post developer response..."
                    className="flex-1 rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={posting}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#5B5AC7] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <Send className="h-3 w-3" />
                    Send
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
