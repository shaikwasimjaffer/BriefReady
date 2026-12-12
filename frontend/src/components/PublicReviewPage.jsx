import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  HelpCircle,
  Loader2,
  MessageSquare,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  fetchPublicReview,
  submitPublicQuestionAnswer,
  submitPublicRequirementDecision,
  submitPublicReviewComment,
} from '../api/collaborationClient';
import { formatUtcTimestamp } from '../utils/formatters';

const APPROVAL_BADGE = {
  APPROVED: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  CHANGES_REQUESTED: 'border-amber-200 bg-amber-50 text-amber-900',
  REJECTED: 'border-rose-200 bg-rose-50 text-rose-900',
  PENDING_REVIEW: 'border-[#E5E7EB] bg-[#F7F8FC] text-[#475467]',
};

export default function PublicReviewPage({ token, onGoHome }) {
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');

  const [reviewerName, setReviewerName] = useState('');
  const [decisionNotes, setDecisionNotes] = useState({});
  const [questionAnswers, setQuestionAnswers] = useState({});
  const [commentBody, setCommentBody] = useState('');
  const [busyKey, setBusyKey] = useState('');

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const meta = document.createElement('meta');
    meta.name = 'referrer';
    meta.content = 'no-referrer';
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await fetchPublicReview(token);
        if (!active) return;
        setSnapshot(data);
        const initialAnswers = {};
        (data.clarificationQuestions || []).forEach((q) => {
          if (q.answerText) initialAnswers[q.questionId] = q.answerText;
        });
        setQuestionAnswers(initialAnswers);
      } catch (err) {
        if (active) {
          setLoadError(err.message || 'This client review link is unavailable, expired, or revoked.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const requireReviewerName = () => {
    if (!reviewerName.trim()) {
      setActionError('Please enter your name in the Reviewer Identity bar above before submitting feedback.');
      return false;
    }
    return true;
  };

  const handleDecision = async (reqKey, status) => {
    setActionError('');
    if (!requireReviewerName()) return;
    setBusyKey(`dec:${reqKey}`);
    try {
      const updated = await submitPublicRequirementDecision(token, {
        requirementKey: reqKey,
        status,
        decisionNote: decisionNotes[reqKey] || '',
        actorName: reviewerName.trim(),
      });
      setSnapshot(updated);
    } catch (err) {
      setActionError(err.message || 'Failed to save requirement decision.');
    } finally {
      setBusyKey('');
    }
  };

  const handleSaveAnswer = async (questionId) => {
    setActionError('');
    if (!requireReviewerName()) return;
    const text = (questionAnswers[questionId] || '').trim();
    if (!text) {
      setActionError('Enter your answer before saving.');
      return;
    }
    setBusyKey(`ans:${questionId}`);
    try {
      const updated = await submitPublicQuestionAnswer(token, {
        questionId,
        answerText: text,
        responderName: reviewerName.trim(),
      });
      setSnapshot(updated);
    } catch (err) {
      setActionError(err.message || 'Failed to save clarification answer.');
    } finally {
      setBusyKey('');
    }
  };

  const handleComment = async (e) => {
    e.preventDefault();
    setActionError('');
    if (!requireReviewerName()) return;
    if (!commentBody.trim()) return;
    setBusyKey('comment');
    try {
      const updated = await submitPublicReviewComment(token, {
        authorName: reviewerName.trim(),
        body: commentBody.trim(),
      });
      setSnapshot(updated);
      setCommentBody('');
    } catch (err) {
      setActionError(err.message || 'Failed to post comment.');
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FC] text-[#202939]">
      <header className="border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#5B5AC7] text-white">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#202939]">BriefReady Client Review Portal</p>
              <p className="text-[11px] text-[#596579]">No account sign-in required • Token-scoped workspace</p>
            </div>
          </div>
          {onGoHome && (
            <button
              type="button"
              onClick={onGoHome}
              className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#202939] hover:bg-[#F7F8FC]"
            >
              Open BriefReady App
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6">
        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-[#E5E7EB] bg-white p-12 text-sm text-[#475467]">
            <Loader2 className="h-4 w-4 animate-spin text-[#4F4EC0]" />
            Loading client review workspace...
          </div>
        ) : loadError ? (
          <div className="rounded-xl border border-rose-200 bg-white p-8 text-center shadow-2xs">
            <AlertTriangle className="mx-auto h-8 w-8 text-rose-600" />
            <h1 className="mt-3 text-lg font-semibold text-[#202939]">Review Link Unavailable</h1>
            <p className="mt-1 text-sm text-[#475467]">{loadError}</p>
          </div>
        ) : (
          snapshot && (
            <>
              <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-2xs space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[#F0F0FF] px-2.5 py-0.5 text-xs font-semibold text-[#4F4EC0]">
                        Version v{snapshot.versionNumber}
                      </span>
                      {snapshot.resolvedProjectType && (
                        <span className="rounded-md border border-[#E5E7EB] bg-[#F7F8FC] px-2.5 py-0.5 text-xs text-[#475467]">
                          {snapshot.resolvedProjectType}
                        </span>
                      )}
                      {snapshot.label && (
                        <span className="text-xs font-medium text-[#596579]">{snapshot.label}</span>
                      )}
                    </div>
                    <h1 className="mt-2 text-xl font-bold text-[#202939]">{snapshot.projectTitle}</h1>
                    {snapshot.clientName && (
                      <p className="text-xs text-[#475467]">Prepared for: {snapshot.clientName}</p>
                    )}
                  </div>
                  {snapshot.expiresAt && (
                    <span className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FC] px-2.5 py-1 text-[11px] text-[#596579]">
                      Expires {formatUtcTimestamp(snapshot.expiresAt)}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 border-t border-[#F0F1F5] pt-3 text-xs sm:grid-cols-2">
                  <div>
                    <p className="font-semibold text-[#202939]">Project Overview</p>
                    <p className="mt-1 text-[#475467]">{snapshot.projectOverview}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#202939]">Objective &amp; Timeline</p>
                    <p className="mt-1 text-[#475467]">
                      {snapshot.projectObjective}
                      {snapshot.timelineAndMilestones ? ` — Timeline: ${snapshot.timelineAndMilestones}` : ''}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-[#7776D8]/35 bg-[#F5F6FF] p-3.5">
                  <label htmlFor="client-reviewer-name" className="block text-xs font-semibold text-[#202939]">
                    Your Name (Reviewer Identity)
                  </label>
                  <input
                    id="client-reviewer-name"
                    type="text"
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    placeholder="e.g., Dr. Meera Nair (Product Owner)"
                    className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#202939]"
                  />
                </div>

                {actionError && (
                  <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                    {actionError}
                  </p>
                )}
              </section>

              <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-2xs space-y-4">
                <h2 className="flex items-center gap-2 text-base font-semibold text-[#202939]">
                  <ShieldCheck className="h-4 w-4 text-[#4F4EC0]" />
                  Requirement Decisions ({snapshot.requirements.length})
                </h2>

                {snapshot.requirements.map((req) => (
                  <div key={req.requirementKey} className="rounded-xl border border-[#E5E7EB] bg-[#FCFDFE] p-4 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="rounded bg-white border border-[#E5E7EB] px-2 py-0.5 font-semibold text-[#202939]">
                            {req.classification}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 font-semibold ${
                              APPROVAL_BADGE[req.approvalStatus] || APPROVAL_BADGE.PENDING_REVIEW
                            }`}
                          >
                            {req.approvalStatus.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm font-semibold text-[#202939]">{req.requirement}</p>
                        {req.sourceQuote && (
                          <p className="mt-1 text-xs italic text-[#475467]">
                            Original quote: &ldquo;{req.sourceQuote}&rdquo; ({req.verificationStatus})
                          </p>
                        )}
                      </div>
                    </div>

                    {req.decisionNote && (
                      <p className="rounded-lg bg-[#F7F8FC] px-3 py-1.5 text-xs text-[#475467]">
                        <strong>Latest note ({req.actorName}):</strong> {req.decisionNote}
                      </p>
                    )}

                    {snapshot.allowRequirementDecisions && (
                      <div className="space-y-2 pt-1">
                        <input
                          type="text"
                          value={decisionNotes[req.requirementKey] ?? ''}
                          onChange={(e) =>
                            setDecisionNotes((prev) => ({ ...prev, [req.requirementKey]: e.target.value }))
                          }
                          placeholder="Optional rationale or scope clarification note..."
                          aria-label={`Decision note for ${req.requirement}`}
                          className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busyKey === `dec:${req.requirementKey}`}
                            onClick={() => handleDecision(req.requirementKey, 'APPROVED')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === `dec:${req.requirementKey}`}
                            onClick={() => handleDecision(req.requirementKey, 'CHANGES_REQUESTED')}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Request Changes
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === `dec:${req.requirementKey}`}
                            onClick={() => handleDecision(req.requirementKey, 'REJECTED')}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </section>

              <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-2xs space-y-4">
                <h2 className="flex items-center gap-2 text-base font-semibold text-[#202939]">
                  <HelpCircle className="h-4 w-4 text-[#4F4EC0]" />
                  Clarification Questions ({snapshot.clarificationQuestions.length})
                </h2>
                <p className="text-xs text-[#596579]">
                  Your answers are stored cleanly as client responses and do not overwrite your original request quotes.
                </p>

                {snapshot.clarificationQuestions.map((q) => (
                  <div key={q.questionId} className="rounded-xl border border-[#E5E7EB] p-4 space-y-2">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="rounded bg-[#F0F0FF] px-2 py-0.5 font-semibold text-[#4F4EC0]">
                        {q.priority}
                      </span>
                      <span className="text-[#596579]">{q.relatedRequirement}</span>
                    </div>
                    <p className="text-sm font-semibold text-[#202939]">{q.question}</p>
                    <p className="text-xs text-[#475467]">{q.whyItMatters}</p>

                    {snapshot.allowQuestionAnswers ? (
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          value={questionAnswers[q.questionId] ?? ''}
                          onChange={(e) =>
                            setQuestionAnswers((prev) => ({ ...prev, [q.questionId]: e.target.value }))
                          }
                          placeholder="Enter clarification answer..."
                          aria-label={`Answer for ${q.question}`}
                          className="flex-1 rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          disabled={busyKey === `ans:${q.questionId}`}
                          onClick={() => handleSaveAnswer(q.questionId)}
                          className="rounded-lg bg-[#5B5AC7] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4F4EC0]"
                        >
                          Save Answer
                        </button>
                      </div>
                    ) : q.answerText ? (
                      <p className="rounded-lg bg-[#F7F8FC] px-3 py-1.5 text-xs text-[#202939]">
                        Answer: {q.answerText}
                      </p>
                    ) : null}
                  </div>
                ))}
              </section>

              <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-2xs space-y-4">
                <h2 className="flex items-center gap-2 text-base font-semibold text-[#202939]">
                  <MessageSquare className="h-4 w-4 text-[#4F4EC0]" />
                  Discussion Thread ({snapshot.comments.length})
                </h2>

                <div className="space-y-2.5">
                  {snapshot.comments.length === 0 ? (
                    <p className="text-xs text-[#596579]">No comments yet.</p>
                  ) : (
                    snapshot.comments.map((c) => (
                      <div key={c.id} className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FC] px-3.5 py-2.5 text-xs">
                        <div className="flex justify-between text-[11px] text-[#596579]">
                          <strong className="text-[#202939]">
                            {c.authorName} • {c.authorType === 'DEVELOPER' ? 'Developer' : 'Client'}
                          </strong>
                          <span>{formatUtcTimestamp(c.createdAt)}</span>
                        </div>
                        <p className="mt-1 text-[#202939]">{c.body}</p>
                      </div>
                    ))
                  )}
                </div>

                {snapshot.allowComments && (
                  <form onSubmit={handleComment} className="flex gap-2">
                    <input
                      type="text"
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      placeholder="Add a comment or question for the developer..."
                      className="flex-1 rounded-lg border border-[#E5E7EB] px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busyKey === 'comment'}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#202939] px-4 py-2 text-xs font-semibold text-white"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Post Comment
                    </button>
                  </form>
                )}
              </section>
            </>
          )
        )}
      </main>
    </div>
  );
}
