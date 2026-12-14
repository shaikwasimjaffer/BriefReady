import { useEffect, useState } from 'react';
import {
  Ban,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  MessageSquare,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { copyTextToClipboard } from '../utils/clipboard';
import { formatUtcTimestamp } from '../utils/formatters';

export default function ClientReviewManagerModal({
  open,
  onClose,
  project,
  reviews,
  onRefreshReviews,
  onCreateReview,
  onRevokeReview,
  onGetReviewDetail,
  onAddDeveloperComment,
}) {
  const [label, setLabel] = useState('');
  const [expiresInDays, setExpiresInDays] = useState(14);
  const [allowComments, setAllowComments] = useState(true);
  const [allowRequirementDecisions, setAllowRequirementDecisions] = useState(true);
  const [allowQuestionAnswers, setAllowQuestionAnswers] = useState(true);
  const [showInternalNotes, setShowInternalNotes] = useState(false);

  const [creating, setCreating] = useState(false);
  const [createdShare, setCreatedShare] = useState(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [selectedReviewId, setSelectedReviewId] = useState(null);
  const [reviewDetail, setReviewDetail] = useState(null);
  const [replyBody, setReplyBody] = useState('');
  const [postingReply, setPostingReply] = useState(false);
  const [revokingId, setRevokingId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && project) {
      onRefreshReviews(project.id);
    }
  }, [open, project, onRefreshReviews]);

  if (!open || !project) {
    return null;
  }

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    const parsedDays = Number(expiresInDays);
    if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 365) {
      setError('Expiration must be a whole number between 1 and 365 days.');
      return;
    }
    setCreating(true);
    try {
      const created = await onCreateReview(project.id, {
        projectVersionNumber: project.currentVersionNumber,
        label: label.trim() || `Review v${project.currentVersionNumber}`,
        expiresInDays: parsedDays,
        allowComments,
        allowRequirementDecisions,
        allowQuestionAnswers,
        showInternalNotes,
      });
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      setCreatedShare({
        ...created,
        fullUrl: `${origin}${created.sharePath}`,
      });
      setLabel('');
      await onRefreshReviews(project.id);
    } catch (err) {
      setError(err.message || 'Could not generate review link.');
    } finally {
      setCreating(false);
    }
  };

  const handleCopyShareUrl = async () => {
    if (!createdShare?.fullUrl) return;
    const ok = await copyTextToClipboard(createdShare.fullUrl);
    if (ok) {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  const openDetail = async (reviewId) => {
    setError('');
    setSelectedReviewId(reviewId);
    try {
      const detail = await onGetReviewDetail(reviewId);
      setReviewDetail(detail);
    } catch (err) {
      setError(err.message || 'Failed to load review details.');
    }
  };

  const handleRevoke = async (reviewId) => {
    if (revokingId) return;
    setError('');
    setRevokingId(reviewId);
    try {
      await onRevokeReview(reviewId);
      await onRefreshReviews(project.id);
      if (selectedReviewId === reviewId) {
        const detail = await onGetReviewDetail(reviewId);
        setReviewDetail(detail);
      }
    } catch (err) {
      setError(err.message || 'Failed to revoke link.');
    } finally {
      setRevokingId(null);
    }
  };

  const handleReplySubmit = async (e) => {
    e.preventDefault();
    if (!replyBody.trim() || !selectedReviewId) return;
    setPostingReply(true);
    setError('');
    try {
      await onAddDeveloperComment(selectedReviewId, replyBody.trim());
      setReplyBody('');
      const detail = await onGetReviewDetail(selectedReviewId);
      setReviewDetail(detail);
      await onRefreshReviews(project.id);
    } catch (err) {
      setError(err.message || 'Failed to post developer reply.');
    } finally {
      setPostingReply(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/40 p-4 "
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-manager-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-[#E8E8E6] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E8E8E6] px-5 py-4">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-[#111111]" aria-hidden="true" />
            <div>
              <h2 id="review-manager-title" className="text-base font-semibold text-[#111111]">
                Client Review &amp; Approval Links — {project.title} (v{project.currentVersionNumber})
              </h2>
              <p className="text-xs text-[#666666]">
                Private share links let your client approve requirements and answer questions without creating an account
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close client review dialog"
            className="rounded-lg p-1.5 text-[#666666] hover:bg-[#FAFAFA] hover:text-[#111111]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {error && (
            <p role="alert" className="rounded-lg border border-dashed border-[#666666] bg-[#FAFAFA] px-3 py-2 text-xs text-[#111111]">
              {error}
            </p>
          )}

          <form onSubmit={handleCreate} noValidate className="space-y-3 rounded-xl border border-[#E8E8E6] bg-[#FAFAFA] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111111]">
              Create New Client Share Link
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#111111]">Review Label</label>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={`Scope Sign-off (v${project.currentVersionNumber})`}
                  className="mt-1 w-full rounded-lg border border-[#E8E8E6] bg-white px-3 py-1.5 text-xs text-[#111111]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111111]">Expires (days)</label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={expiresInDays}
                  onChange={(e) => setExpiresInDays(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E8E8E6] bg-white px-3 py-1.5 text-xs text-[#111111]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <label className="flex items-center gap-1.5 text-[#111111]">
                <input type="checkbox" checked={allowRequirementDecisions} onChange={(e) => setAllowRequirementDecisions(e.target.checked)} />
                Approve / Reject Reqs
              </label>
              <label className="flex items-center gap-1.5 text-[#111111]">
                <input type="checkbox" checked={allowQuestionAnswers} onChange={(e) => setAllowQuestionAnswers(e.target.checked)} />
                Answer Questions
              </label>
              <label className="flex items-center gap-1.5 text-[#111111]">
                <input type="checkbox" checked={allowComments} onChange={(e) => setAllowComments(e.target.checked)} />
                Post Comments
              </label>
              <label className="flex items-center gap-1.5 text-[#111111]">
                <input type="checkbox" checked={showInternalNotes} onChange={(e) => setShowInternalNotes(e.target.checked)} />
                Show Internal Notes
              </label>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#292929] disabled:opacity-60"
            >
              {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />}
              Generate Secret Share Link
            </button>
          </form>

          {createdShare && (
            <div className="rounded-xl border border-[#111111] bg-[#F4F4F2]/70 p-4 space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#111111]">
                <ShieldCheck className="h-4 w-4 text-[#111111]" aria-hidden="true" />
                One-Time Share URL Generated (Only SHA-256 hash stored on server)
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="text"
                  readOnly
                  value={createdShare.fullUrl}
                  aria-label="Generated client review URL"
                  className="flex-1 rounded-lg border border-[#111111] bg-white px-3 py-1.5 font-mono text-xs text-[#111111]"
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyShareUrl}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#111111] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#292929]"
                  >
                    {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedUrl ? 'Copied' : 'Copy Link'}
                  </button>
                  <a
                    href={createdShare.sharePath}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D2D2CF] bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#F4F4F2]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open View
                  </a>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#666666]">
              Share Links &amp; Client Feedback ({(reviews || []).length})
            </h3>
            {(reviews || []).length === 0 ? (
              <p className="text-xs text-[#666666]">No share links created yet for this project.</p>
            ) : (
              reviews.map((rev) => (
                <div key={rev.id} className="rounded-xl border border-[#E8E8E6] bg-white p-4 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#111111]">{rev.label}</span>
                        <span className="rounded bg-[#FAFAFA] px-2 py-0.5 text-[11px] font-medium text-[#555555]">
                          v{rev.versionNumber}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            rev.active ? 'bg-[#F4F4F2] text-[#111111]' : 'bg-[#FAFAFA] text-[#111111]'
                          }`}
                        >
                          {rev.active ? 'Active' : rev.revokedAt ? 'Revoked' : 'Expired'}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#666666]">
                        Created {formatUtcTimestamp(rev.createdAt)} • Expires {formatUtcTimestamp(rev.expiresAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openDetail(rev.id)}
                        className="rounded-lg border border-[#E8E8E6] bg-white px-2.5 py-1 text-xs font-medium text-[#111111] hover:bg-[#FAFAFA]"
                      >
                        {selectedReviewId === rev.id ? 'Reload Details' : 'View Feedback'}
                      </button>
                      {rev.active && (
                        <button
                          type="button"
                          disabled={revokingId === rev.id}
                          onClick={() => handleRevoke(rev.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[#666666] bg-[#FAFAFA] px-2.5 py-1 text-xs font-medium text-[#111111] hover:bg-[#F4F4F2] disabled:opacity-50"
                        >
                          <Ban className="h-3 w-3" />
                          {revokingId === rev.id ? 'Revoking...' : 'Revoke'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 text-[11px]">
                    <span className="rounded bg-[#F4F4F2] px-2 py-0.5 text-[#111111]">Approved: {rev.approvedCount}</span>
                    <span className="rounded bg-[#F4F4F2] px-2 py-0.5 text-[#111111]">Changes Req: {rev.changesRequestedCount}</span>
                    <span className="rounded bg-[#FAFAFA] px-2 py-0.5 text-[#111111]">Rejected: {rev.rejectedCount}</span>
                    <span className="rounded bg-[#FAFAFA] px-2 py-0.5 text-[#555555]">Pending: {rev.pendingCount}</span>
                    <span className="rounded bg-[#F4F4F2] px-2 py-0.5 text-[#111111]">Answers: {rev.answeredQuestionsCount}</span>
                    <span className="rounded bg-[#FAFAFA] px-2 py-0.5 text-[#555555]">Comments: {rev.commentCount}</span>
                  </div>

                  {selectedReviewId === rev.id && reviewDetail && (
                    <div className="mt-3 space-y-3 border-t border-[#E8E8E6] pt-3">
                      {reviewDetail.questions.some((q) => q.answerText) && (
                        <div className="space-y-1.5">
                          <p className="text-xs font-semibold text-[#111111]">Client Clarification Answers:</p>
                          {reviewDetail.questions
                            .filter((q) => q.answerText)
                            .map((q) => (
                              <div key={q.questionId} className="rounded-lg border border-[#E8E8E6] bg-[#FAFAFA] p-2.5 text-xs">
                                <p className="font-medium text-[#111111]">{q.question}</p>
                                <p className="mt-1 text-[#111111]">
                                  <strong>{q.responderName}:</strong> {q.answerText}
                                </p>
                              </div>
                            ))}
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <p className="flex items-center gap-1 text-xs font-semibold text-[#111111]">
                          <MessageSquare className="h-3.5 w-3.5 text-[#111111]" />
                          Review Thread ({reviewDetail.comments.length})
                        </p>
                        {reviewDetail.comments.map((c) => (
                          <div key={c.id} className="rounded-lg border border-[#E8E8E6] bg-white px-3 py-2 text-xs">
                            <div className="flex items-center justify-between text-[11px] text-[#666666]">
                              <span className="font-semibold text-[#111111]">
                                {c.authorName} ({c.authorType})
                              </span>
                              <span>{formatUtcTimestamp(c.createdAt)}</span>
                            </div>
                            <p className="mt-1 text-[#111111]">{c.body}</p>
                          </div>
                        ))}
                        <form onSubmit={handleReplySubmit} className="mt-2 flex gap-2">
                          <input
                            type="text"
                            value={replyBody}
                            onChange={(e) => setReplyBody(e.target.value)}
                            placeholder="Write developer reply to client..."
                            className="flex-1 rounded-lg border border-[#E8E8E6] px-3 py-1.5 text-xs text-[#111111]"
                          />
                          <button
                            type="submit"
                            disabled={postingReply}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#111111] px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            <Send className="h-3 w-3" />
                            Reply
                          </button>
                        </form>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
