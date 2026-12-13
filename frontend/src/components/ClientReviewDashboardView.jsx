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
  const [revokingId, setRevokingId] = useState(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    onRefresh();
  }, [onRefresh]);

  const handleSelectReview = async (reviewId) => {
    setActionError('');
    setSelectedReviewId(reviewId);
    try {
      const d = await onGetReviewDetail(reviewId);
      setDetail(d);
    } catch (err) {
      setActionError(err?.message || 'Could not load client review details.');
    }
  };

  const handleRevoke = async (reviewId) => {
    if (revokingId) return;
    setActionError('');
    setRevokingId(reviewId);
    try {
      await onRevokeReview(reviewId);
      await onRefresh();
      if (selectedReviewId === reviewId) {
        const d = await onGetReviewDetail(reviewId);
        setDetail(d);
      }
    } catch (err) {
      setActionError(err?.message || 'Failed to revoke client review link.');
    } finally {
      setRevokingId(null);
    }
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!selectedReviewId || !reply.trim() || posting) return;
    setActionError('');
    setPosting(true);
    try {
      await onAddDeveloperComment(selectedReviewId, reply.trim());
      setReply('');
      const d = await onGetReviewDetail(selectedReviewId);
      setDetail(d);
      await onRefresh();
    } catch (err) {
      setActionError(err?.message || 'Failed to post developer response.');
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
      <div className="flex flex-col gap-3 rounded-xl border border-[#E8E8E6] bg-white p-5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-[#111111]">
            <Users className="h-5 w-5 text-[#111111]" aria-hidden="true" />
            Client Review &amp; Approval Dashboard
          </h2>
          <p className="mt-1 text-xs text-[#555555]">
            Live session summary of client approvals, change requests, clarification answers, and comments.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8E8E6] bg-white px-3 py-2 text-xs font-medium text-[#111111] hover:bg-[#FAFAFA]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh Metrics
        </button>
      </div>

      {actionError && (
        <p role="alert" className="rounded-lg border border-dashed border-[#666666] bg-[#FAFAFA] px-4 py-2.5 text-xs text-[#111111]">
          {actionError}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E8E8E6] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-[#666666]">Approved Reqs</p>
          <p className="mt-1 text-2xl font-bold text-[#111111]">{metrics.approvedCount}</p>
        </div>
        <div className="rounded-xl border border-[#E8E8E6] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-[#666666]">Changes Requested</p>
          <p className="mt-1 text-2xl font-bold text-[#555555]">{metrics.changesRequestedCount}</p>
        </div>
        <div className="rounded-xl border border-[#E8E8E6] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-[#666666]">Rejected / Pending</p>
          <p className="mt-1 text-2xl font-bold text-[#111111]">
            {metrics.rejectedCount} / {metrics.pendingCount}
          </p>
        </div>
        <div className="rounded-xl border border-[#E8E8E6] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-[#666666]">Answers / Comments</p>
          <p className="mt-1 text-2xl font-bold text-[#111111]">
            {metrics.totalQuestionAnswers} / {metrics.totalComments}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          {metrics.reviews.length === 0 ? (
            <div className="rounded-xl border border-[#E8E8E6] bg-white p-6 text-center text-xs text-[#555555]">
              No client reviews created yet. Open any saved project and click <strong>Share Review</strong>.
            </div>
          ) : (
            metrics.reviews.map((rev) => (
              <div
                key={rev.id}
                className={`rounded-xl border bg-white p-4 shadow-2xs transition ${
                  selectedReviewId === rev.id ? 'border-[#111111] ring-2 ring-[#111111]/10' : 'border-[#E8E8E6]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#111111]">{rev.projectTitle}</p>
                    <p className="text-xs text-[#555555]">
                      {rev.label} • v{rev.versionNumber}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      rev.active ? 'bg-[#F4F4F2] text-[#111111]' : 'bg-[#FAFAFA] text-[#111111]'
                    }`}
                  >
                    {rev.active ? 'Active' : rev.revokedAt ? 'Revoked' : 'Expired'}
                  </span>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded bg-[#F4F4F2] px-2 py-0.5 text-[#111111]">Approved: {rev.approvedCount}</span>
                  <span className="rounded bg-[#F4F4F2] px-2 py-0.5 text-[#111111]">Changes: {rev.changesRequestedCount}</span>
                  <span className="rounded bg-[#FAFAFA] px-2 py-0.5 text-[#111111]">Rejected: {rev.rejectedCount}</span>
                  <span className="rounded bg-[#FAFAFA] px-2 py-0.5 text-[#555555]">Pending: {rev.pendingCount}</span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectReview(rev.id)}
                    className="rounded-md bg-[#111111] px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    Inspect Feedback
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenProject(rev.projectId)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E8E8E6] px-2.5 py-1 text-xs text-[#111111]"
                  >
                    <FolderOpen className="h-3 w-3" />
                    Open Project
                  </button>
                  {rev.active && (
                    <button
                      type="button"
                      disabled={revokingId === rev.id}
                      onClick={() => handleRevoke(rev.id)}
                      className="rounded-md border border-dashed border-[#666666] px-2.5 py-1 text-xs text-[#111111] disabled:opacity-50"
                    >
                      {revokingId === rev.id ? 'Revoking...' : 'Revoke'}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="rounded-xl border border-[#E8E8E6] bg-white p-5">
          {!detail ? (
            <div className="flex h-full min-h-48 items-center justify-center text-center text-xs text-[#666666]">
              Select any client review card to inspect requirement decisions, answers, and reply chronologically.
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#111111]">
                  {detail.summary.projectTitle} — {detail.summary.label}
                </h3>
                <p className="text-[11px] text-[#666666]">Version v{detail.summary.versionNumber}</p>
              </div>

              <div className="space-y-2">
                <p className="flex items-center gap-1 text-xs font-semibold text-[#111111]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#111111]" />
                  Requirement Approvals
                </p>
                {detail.requirements.map((req) => (
                  <div key={req.requirementKey} className="rounded-lg border border-[#E8E8E6] bg-[#FAFAFA] p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#111111]">{req.requirement}</span>
                      <span className="shrink-0 rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-[#111111]">
                        {req.approvalStatus}
                      </span>
                    </div>
                    {req.decisionNote && (
                      <p className="mt-1 text-[11px] text-[#555555]">
                        Note ({req.actorName}): {req.decisionNote}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {detail.questions?.some((q) => q.answerText) && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#111111]">Client Clarification Answers</p>
                  {detail.questions
                    .filter((q) => q.answerText)
                    .map((q) => (
                      <div key={q.questionId} className="rounded-lg border border-[#E8E8E6] bg-[#FAFAFA] p-2.5 text-xs">
                        <p className="font-medium text-[#111111]">{q.question}</p>
                        <p className="mt-1 text-[#505050]">
                          <strong className="text-[#111111]">{q.responderName}:</strong> {q.answerText}
                        </p>
                      </div>
                    ))}
                </div>
              )}

              <div className="space-y-2">
                <p className="flex items-center gap-1 text-xs font-semibold text-[#111111]">
                  <MessageSquare className="h-3.5 w-3.5 text-[#111111]" />
                  Chronological Thread ({detail.comments.length})
                </p>
                <div className="max-h-56 space-y-2 overflow-y-auto">
                  {detail.comments.map((c) => (
                    <div key={c.id} className="rounded-lg border border-[#E8E8E6] p-2.5 text-xs">
                      <div className="flex justify-between text-[11px] text-[#666666]">
                        <strong className="text-[#111111]">
                          {c.authorName} ({c.authorType})
                        </strong>
                        <span>{formatUtcTimestamp(c.createdAt)}</span>
                      </div>
                      <p className="mt-1 text-[#111111]">{c.body}</p>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleReply} className="flex gap-2">
                  <input
                    type="text"
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder="Post developer response..."
                    className="flex-1 rounded-lg border border-[#E8E8E6] px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={posting}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#111111] px-3 py-1.5 text-xs font-semibold text-white"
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
