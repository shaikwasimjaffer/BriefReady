import { useEffect, useState } from 'react';
import { AlertCircle, ArrowUp, Check, ChevronDown, FileText, Loader2, X } from 'lucide-react';
import { MAX_REQUEST_LENGTH, PROJECT_TYPE_OPTIONS } from '../api/analysisClient';
import AutoResizeTextarea from './AutoResizeTextarea';

const REQUEST_PROMPTS = [
  'Email, Slack thread, meeting notes, or a rough idea…',
  'What does your client want to build?',
  'Paste the conversation. We’ll organize the details.',
  'What problem is the client trying to solve?',
  'What should the finished product help people do?',
  'Which features did the client ask for?',
  'What needs to be included in the first release?',
  'Are there deadlines or launch dates to plan around?',
  'What budget or cost limits did the client mention?',
  'Who will use this product or service?',
  'What platforms or devices should it support?',
  'Does the client have a preferred design or brand style?',
  'What existing tools need to connect to this project?',
  'Are there examples or competitors the client referenced?',
  'What should happen when a user signs in?',
  'What information should the product collect or display?',
  'Which user roles or permissions are needed?',
  'What does success look like for this project?',
  'What constraints could affect the solution?',
  'Did the client mention accessibility requirements?',
  'Are there security or privacy expectations?',
  'What content or assets will the client provide?',
  'Who is responsible for writing and updating content?',
  'What needs to happen at launch?',
  'Does the project need an admin dashboard?',
  'What reports or analytics would be useful?',
  'How should customers contact the business?',
  'Does the client need payments or subscriptions?',
  'Are there shipping, booking, or scheduling needs?',
  'What should the team deliver at handoff?',
  'What has the client already decided?',
  'Which decisions are still open?',
  'Are there dependencies on another team or vendor?',
  'What should be out of scope for this phase?',
  'Does the client need the project in multiple languages?',
  'What integrations are essential for launch?',
  'How should the experience work on mobile?',
  'Does the client expect a redesign or a new build?',
  'What should existing users keep access to?',
  'Are there migration needs from an existing system?',
  'What testing or approval steps are expected?',
  'Who will review and approve the final work?',
  'What support is needed after launch?',
];
const HERO_WORDS = ['obvious.', 'clear.', 'aligned.'];

export default function RequestForm({
  rawText,
  onRawTextChange,
  projectType,
  onProjectTypeChange,
  onSubmit,
  onClear,
  onLoadSample,
  isLoading,
  validationError,
  apiError,
  hasAnalysis = false,
  onFollowUpSubmit,
}) {
  const [followUpText, setFollowUpText] = useState('');
  const [followUpMode, setFollowUpMode] = useState('append');
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [animatedPlaceholder, setAnimatedPlaceholder] = useState('');
  const [requestFocused, setRequestFocused] = useState(false);
  const [heroWord, setHeroWord] = useState('obvious.');
  const [projectTypeOpen, setProjectTypeOpen] = useState(false);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    let timer;
    let wordIndex = 0;
    let charIndex = HERO_WORDS[0].length;
    let deleting = true;
    let completedRounds = 0;
    const animate = () => {
      const word = HERO_WORDS[wordIndex];
      if (deleting) {
        charIndex -= 1;
        setHeroWord(word.slice(0, charIndex));
        if (charIndex === 0) {
          deleting = false;
          wordIndex = (wordIndex + 1) % HERO_WORDS.length;
          if (wordIndex === 0) completedRounds += 1;
        }
      } else {
        charIndex += 1;
        setHeroWord(HERO_WORDS[wordIndex].slice(0, charIndex));
        if (charIndex === HERO_WORDS[wordIndex].length) {
          if (wordIndex === HERO_WORDS.length - 1 && completedRounds >= 1) return;
          deleting = true;
        }
      }
      const delay = deleting && charIndex === HERO_WORDS[wordIndex].length
        ? 2600
        : deleting ? 180 : 320;
      timer = window.setTimeout(animate, delay);
    };
    timer = window.setTimeout(animate, 2600);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (rawText || requestFocused || hasAnalysis || isLoading) return undefined;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return undefined;
    let timer;
    let char = 0;
    let promptIndex = placeholderIndex;
    const typeNext = () => {
      const prompt = REQUEST_PROMPTS[promptIndex];
      char += 1;
      setAnimatedPlaceholder(prompt.slice(0, char));
      if (char < prompt.length) {
        timer = window.setTimeout(typeNext, 34);
      } else {
        timer = window.setTimeout(() => {
          promptIndex = (promptIndex + 1) % REQUEST_PROMPTS.length;
          char = 0;
          setPlaceholderIndex(promptIndex);
          setAnimatedPlaceholder('');
          timer = window.setTimeout(typeNext, 220);
        }, 1500);
      }
    };
    timer = window.setTimeout(typeNext, 250);
    return () => window.clearTimeout(timer);
  }, [rawText, requestFocused, hasAnalysis, isLoading, placeholderIndex]);

  const charCount = rawText.length;
  const trimmedCount = rawText.trim().length;
  const isOverLimit = charCount > MAX_REQUEST_LENGTH;
  const isAnalyzeDisabled = isLoading || trimmedCount === 0 || isOverLimit;

  const handleSubmit = (event) => {
    event?.preventDefault();
    if (!isLoading) {
      onSubmit();
    }
  };

  // Enter submits for analysis; Shift+Enter inserts a newline in the request.
  const handleMainKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent?.isComposing) {
      event.preventDefault();
      if (!isLoading) {
        onSubmit();
      }
    }
  };

  const handleFollowUp = (event) => {
    event?.preventDefault();
    const trimmed = followUpText.trim();
    if (!trimmed || isLoading) return;
    if (followUpMode === 'replace') {
      onFollowUpSubmit?.(trimmed);
    } else {
      const combined = rawText.trim() ? `${rawText.trim()}\n\nAdditional client context: ${trimmed}` : trimmed;
      onFollowUpSubmit?.(combined);
    }
    setFollowUpText('');
  };

  // Bottom refinement box when an analysis is already open
  if (hasAnalysis && !isLoading) {
    return (
      <section aria-labelledby="request-form-heading" className="border-t border-[#E8E8E6] pt-6">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="request-form-heading" className="text-sm font-medium text-[#111111]">
              Refine or update this analysis
            </h2>
            <p className="text-xs text-[#555555]">
              Add follow-up client notes or edit the original request and re-analyze.
            </p>
          </div>
          <div className="inline-flex rounded-md border border-[#E8E8E6] bg-[#FAFAFA] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setFollowUpMode('append')}
              className={`rounded px-2 py-1 transition ${
                followUpMode === 'append' ? 'bg-[#FFFFFF] font-medium text-[#111111] shadow-2xs' : 'text-[#555555]'
              }`}
            >
              Add note
            </button>
            <button
              type="button"
              onClick={() => setFollowUpMode('replace')}
              className={`rounded px-2 py-1 transition ${
                followUpMode === 'replace' ? 'bg-[#FFFFFF] font-medium text-[#111111] shadow-2xs' : 'text-[#555555]'
              }`}
            >
              Replace request
            </button>
          </div>
        </div>

        <form
          onSubmit={handleFollowUp}
          className="rounded-lg border border-[#D2D2CF] bg-[#FFFFFF] p-3 transition focus-within:border-[#111111]"
          noValidate
        >
          <AutoResizeTextarea
            minRows={1}
            aria-label="Add client notes or follow-up details"
            value={followUpText}
            onChange={(e) => setFollowUpText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent?.isComposing) {
                e.preventDefault();
                handleFollowUp();
              }
            }}
            placeholder="Paste a client reply or extra scope details..."
            className="w-full resize-none bg-transparent px-1 py-1 text-sm leading-relaxed text-[#111111] placeholder:text-[#666666] focus:outline-none"
          />

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E8E8E6] pt-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="project-type-select" className="sr-only">
                Project type
              </label>
              <select
                id="project-type-select"
                aria-label="Project type"
                value={projectType}
                onChange={(e) => onProjectTypeChange(e.target.value)}
                className="rounded-md border border-[#E8E8E6] bg-[#FAFAFA] px-2.5 py-1.5 text-xs text-[#111111] focus:border-[#111111]"
              >
                {PROJECT_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onSubmit()}
                className="rounded-md border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#555555] hover:border-[#D2D2CF] hover:text-[#111111]"
              >
                Re-analyze current message
              </button>
            </div>

            <button
              type="submit"
              disabled={!followUpText.trim() || isLoading}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#111111] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] transition hover:bg-[#292929] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
              <span>Re-analyze</span>
            </button>
          </div>
        </form>

        <details className="mt-3 rounded-lg border border-[#E8E8E6] bg-[#FAFAFA] px-3.5 py-2.5">
          <summary className="cursor-pointer text-xs font-medium text-[#555555] hover:text-[#111111]">
            Edit full client request ({charCount.toLocaleString()} / {MAX_REQUEST_LENGTH.toLocaleString()} chars)
          </summary>
          <div className="mt-3 space-y-2.5">
            <label htmlFor="client-request-textarea" className="sr-only">
              Client request
            </label>
            <textarea
              id="client-request-textarea"
              rows={4}
              value={rawText}
              onChange={(e) => onRawTextChange(e.target.value)}
              className="w-full rounded-md border border-[#E8E8E6] bg-[#FFFFFF] px-3 py-2 text-sm leading-relaxed text-[#111111] focus:border-[#111111]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClear}
                className="rounded-md border border-[#E8E8E6] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#555555] hover:text-[#111111]"
              >
                Clear
              </button>
              <button
                type="button"
                disabled={isAnalyzeDisabled}
                onClick={() => onSubmit()}
                className="rounded-md bg-[#111111] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#292929] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Analyze request
              </button>
            </div>
          </div>
        </details>
      </section>
    );
  }

  return (
    <section aria-labelledby="request-form-heading" className="space-y-5 sm:space-y-6">
      {isLoading ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-[#E8E8E6] bg-[#FAFAFA] p-4">
            <p className="text-xs font-medium text-[#555555]">Client request</p>
            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#111111]">{rawText}</p>
          </div>

          <div className="analysis-progress-card rounded-xl border border-[#E8E8E6] bg-[#FFFFFF] p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="analysis-spinner-wrap"><Loader2 className="h-4 w-4 animate-spin text-[#111111]" strokeWidth={1.75} aria-hidden="true" /></span>
              <div><p className="text-sm font-semibold text-[#111111]">Analyzing your client request</p><p className="mt-0.5 text-xs text-[#666666]">Finding the details that move the project forward</p></div>
            </div>
            <div className="analysis-progress-track mt-5" aria-hidden="true"><span /></div>
            <ul className="mt-4 space-y-2.5 text-xs text-[#555555]">
              <li className="analysis-step flex items-center gap-2.5 text-[#111111]">
                <span className="analysis-step-done"><Check className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden="true" /></span>
                <span>Preserving original client message</span>
              </li>
              <li className="analysis-step analysis-step-current flex items-center gap-2.5 text-[#111111]">
                <span className="analysis-step-active"><Loader2 className="h-3 w-3 shrink-0 animate-spin" strokeWidth={1.75} aria-hidden="true" /></span>
                <span>Extracting requirements and checking exact quotes</span>
              </li>
              <li className="analysis-step flex items-center gap-2.5 text-[#666666]">
                <span className="analysis-step-pending" aria-hidden="true" />
                <span>Identifying missing decisions, client questions, and structured brief</span>
              </li>
            </ul>
          </div>
        </div>
      ) : (
        <>
        <div className="space-y-2 text-center">
          <h2 id="request-form-heading" className="text-[32px] font-semibold leading-tight tracking-[-0.04em] text-[#111111] sm:text-[40px]">
            Make the next step <span className="hero-word font-medium text-[#686864]">{heroWord}<span className="hero-caret" aria-hidden="true" /></span>
          </h2>
          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-[#555555]">
            Turn client conversations into a clear brief your team can act on and your client can review.
          </p>
        </div>
        </>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="composer-alive rounded-[18px] border border-[#C9CCC9] bg-[#FFFFFF] p-4 transition focus-within:border-[#777C78] focus-within:shadow-[0_8px_26px_-12px_rgba(17,17,17,0.24)] sm:p-5"
      >
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <label htmlFor="client-request-textarea" className="sr-only">
              Paste the conversation
            </label>
            <span
              className={`font-sans text-[11px] tracking-[0.01em] tabular-nums ${
                isOverLimit ? 'font-semibold text-[#111111] underline' : 'text-[#666666]'
              }`}
              aria-live="polite"
            >
              {charCount.toLocaleString()} / {MAX_REQUEST_LENGTH.toLocaleString()} chars
            </span>
          </div>

          <AutoResizeTextarea
            id="client-request-textarea"
            minRows={1}
            maxHeightPx={220}
            value={rawText}
            onChange={(e) => onRawTextChange(e.target.value)}
            onKeyDown={handleMainKeyDown}
            disabled={isLoading}
            placeholder={!rawText && !requestFocused && !hasAnalysis && !isLoading ? animatedPlaceholder || REQUEST_PROMPTS[placeholderIndex] : ''}
            onFocus={() => setRequestFocused(true)}
            onBlur={() => setRequestFocused(false)}
            className="w-full resize-none rounded-xl bg-[#FAFBFA] px-3.5 py-1 text-sm leading-5 text-[#111111] placeholder:text-[#858A8E] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:px-4"
          />

          {(validationError || isOverLimit) && (
            <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#111111]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {validationError ||
                `Request exceeds the ${MAX_REQUEST_LENGTH.toLocaleString()}-character limit. Shorten the message before analyzing.`}
            </p>
          )}
        </div>

        <div className="mt-3 flex flex-col gap-3 border-t border-[#ECEEEC] pt-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-full sm:w-44">
              <label id="project-type-label" className="sr-only">
                Project type
              </label>
              <div className="relative">
                <button type="button" id="project-type-select" aria-labelledby="project-type-label" aria-haspopup="listbox" aria-expanded={projectTypeOpen} disabled={isLoading} onClick={() => setProjectTypeOpen((open) => !open)} onKeyDown={(event) => { if (event.key === 'ArrowDown') setProjectTypeOpen(true); if (event.key === 'Escape') setProjectTypeOpen(false); }} className="inline-flex h-10 w-full items-center justify-between rounded-lg border border-[#E1E3E1] bg-[#FAFAFA] px-3 text-left text-sm text-[#222222] transition hover:border-[#C4C8C4] focus-visible:border-[#111111] disabled:opacity-60">
                  <span>{PROJECT_TYPE_OPTIONS.find((option) => option.value === projectType)?.label || 'Auto-detect'}</span>
                  <ChevronDown className={`h-4 w-4 text-[#666666] transition-transform ${projectTypeOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
                {projectTypeOpen && !isLoading && (
                  <ul role="listbox" aria-labelledby="project-type-label" className="absolute left-0 top-[calc(100%+6px)] z-30 w-[min(280px,calc(100vw-3rem))] overflow-hidden rounded-xl border border-[#E1E3E1] bg-white p-1.5 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.22)]">
                    {PROJECT_TYPE_OPTIONS.map((option) => (
                      <li key={option.value} role="option" aria-selected={projectType === option.value}>
                        <button type="button" onClick={() => { onProjectTypeChange(option.value); setProjectTypeOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition ${projectType === option.value ? 'bg-[#F3F4F2] font-medium text-[#111111]' : 'text-[#454845] hover:bg-[#F7F8F6]'}`}>
                          {option.label}{projectType === option.value && <Check className="h-4 w-4" aria-hidden="true" />}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onLoadSample}
              disabled={isLoading}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E1E3E1] bg-white px-3.5 text-sm font-medium text-[#414541] transition hover:border-[#BFC4BF] hover:bg-[#FAFAFA] hover:text-[#111111] disabled:opacity-50"
            >
              <FileText className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
              Load sample request
            </button>

            <button
              type="button"
              onClick={onClear}
              disabled={isLoading || (!rawText && projectType === 'AUTO_DETECT')}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-transparent px-3 text-sm text-[#666666] transition hover:border-[#E8E8E6] hover:bg-[#F7F7F6] hover:text-[#222222] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
              Clear
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <button
              type="submit"
              disabled={isAnalyzeDisabled}
              className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-md bg-[#111111] px-5 py-3 text-sm font-medium text-[#FFFFFF] transition hover:bg-[#292929] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                  Analyzing...
                </>
              ) : (
                'Analyze request'
              )}
            </button>
          </div>
        </div>

        {apiError && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-[#D2D2CF] bg-[#F4F4F2] px-3.5 py-2.5 text-xs text-[#111111]"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" strokeWidth={1.75} aria-hidden="true" />
                <div>
                  <p className="font-medium">We couldn&apos;t analyze this request. Your original text is still available.</p>
                  <p className="mt-0.5 text-[#555555]">{apiError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onSubmit}
                disabled={isLoading || !rawText.trim()}
                className="self-start rounded-md border border-[#111111] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#111111] transition hover:bg-[#111111] hover:text-[#FFFFFF] sm:self-center"
              >
                Retry analysis
              </button>
            </div>
          </div>
        )}
      </form>
    </section>
  );
}
