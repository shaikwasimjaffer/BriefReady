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
  const [animatedPlaceholder, setAnimatedPlaceholder] = useState(null);
  const [requestFocused, setRequestFocused] = useState(false);
  const [heroWord, setHeroWord] = useState('obvious.');
  const [heroWordChanging, setHeroWordChanging] = useState(false);
  const prefersReducedMotion = typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    let timer;
    let wordIndex = 0;
    let completedRounds = 0;
    const advanceWord = () => {
      setHeroWordChanging(true);
      timer = window.setTimeout(() => {
        wordIndex = (wordIndex + 1) % HERO_WORDS.length;
        if (wordIndex === 0) completedRounds += 1;
        setHeroWord(HERO_WORDS[wordIndex]);
        setHeroWordChanging(false);
        if (completedRounds >= 1 && wordIndex === HERO_WORDS.length - 1) return;
        timer = window.setTimeout(advanceWord, 2800);
      }, 220);
    };
    timer = window.setTimeout(advanceWord, 2800);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (rawText || requestFocused || hasAnalysis || isLoading || prefersReducedMotion) return undefined;

    let timer;
    let characterIndex = 0;
    let promptIndex = placeholderIndex;
    const typeNextCharacter = () => {
      const prompt = REQUEST_PROMPTS[promptIndex];
      characterIndex += 1;
      setAnimatedPlaceholder(prompt.slice(0, characterIndex));

      if (characterIndex < prompt.length) {
        timer = window.setTimeout(typeNextCharacter, 34);
        return;
      }

      timer = window.setTimeout(() => {
        promptIndex = (promptIndex + 1) % REQUEST_PROMPTS.length;
        characterIndex = 0;
        setPlaceholderIndex(promptIndex);
        setAnimatedPlaceholder('');
      }, 1800);
    };

    timer = window.setTimeout(typeNextCharacter, 300);
    return () => window.clearTimeout(timer);
  }, [rawText, requestFocused, hasAnalysis, isLoading, placeholderIndex, prefersReducedMotion]);

  const charCount = rawText.length;
  const trimmedCount = rawText.trim().length;
  const isOverLimit = charCount > MAX_REQUEST_LENGTH;
  const overLimitBy = charCount - MAX_REQUEST_LENGTH;
  const isAnalyzeDisabled = isLoading || trimmedCount === 0 || isOverLimit;
  const activePlaceholder = requestFocused || animatedPlaceholder === null || prefersReducedMotion
    ? REQUEST_PROMPTS[placeholderIndex]
    : animatedPlaceholder;

  const handleLoadSampleClick = () => {
    setAnimatedPlaceholder(null);
    onLoadSample();
  };

  const handleClearClick = () => {
    setAnimatedPlaceholder(null);
    onClear();
  };

  const handleSubmit = (event) => {
    event?.preventDefault();
    if (!isLoading && !isOverLimit) {
      onSubmit();
    }
  };

  // Enter submits for analysis; Shift+Enter inserts a newline in the request.
  const handleMainKeyDown = (event) => {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent?.isComposing &&
      event.nativeEvent?.keyCode !== 229
    ) {
      event.preventDefault();
      if (!isLoading && !isOverLimit) {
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
    <section
      aria-labelledby={!isLoading ? 'request-form-heading' : undefined}
      aria-label={isLoading ? 'Client request analysis in progress' : undefined}
      className="space-y-5 sm:space-y-6"
    >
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
            Make the next step <span className={`hero-word font-medium text-[#686864]${heroWordChanging ? ' hero-word-changing' : ''}`}>{heroWord}</span>
          </h2>
          <p className="mx-auto max-w-3xl text-base leading-relaxed text-[#555555]">
            Paste the client conversation. We’ll pull out what’s agreed, surface open decisions, and shape a brief your team can build from.
          </p>
        </div>
        </>
      )}

      <form
        onSubmit={handleSubmit}
        aria-busy={isLoading}
        noValidate
        className="composer-alive rounded-[18px] border border-[#C9CCC9] bg-[#FFFFFF] p-4 transition focus-within:border-[#777C78] focus-within:shadow-[0_8px_26px_-12px_rgba(17,17,17,0.24)] sm:p-5"
      >
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <label htmlFor="client-request-textarea" className="sr-only">
              Paste the conversation
            </label>
            <span
              id="client-request-count"
              className={`font-sans text-[11px] tracking-[0.01em] tabular-nums ${
                isOverLimit ? 'font-semibold text-[#B42318]' : 'text-[#666666]'
              }`}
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
            aria-invalid={Boolean(validationError || isOverLimit)}
            aria-describedby={`client-request-count client-request-shortcut${validationError || isOverLimit ? ' client-request-error' : ''}`}
            aria-keyshortcuts="Enter Shift+Enter"
            aria-required="true"
            placeholder={!rawText && !hasAnalysis && !isLoading ? activePlaceholder : ''}
            onFocus={() => {
              setRequestFocused(true);
              setAnimatedPlaceholder(null);
            }}
            onBlur={() => {
              setRequestFocused(false);
              setAnimatedPlaceholder('');
            }}
            className="min-h-11 w-full resize-none rounded-xl bg-transparent px-3.5 py-1 text-sm leading-5 text-[#111111] placeholder:text-[#858A8E] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[1.75rem] sm:px-4"
          />
          <span id="client-request-shortcut" className="sr-only">
            Press Enter to analyze the request. Press Shift+Enter to add a new line.
          </span>

          {(validationError || isOverLimit) && (
            <p id="client-request-error" role="alert" className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#B42318]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {validationError ||
                `Request exceeds the limit by ${overLimitBy.toLocaleString()} ${overLimitBy === 1 ? 'character' : 'characters'}. Shorten it to continue.`}
            </p>
          )}
        </div>

        <div className="mt-3 flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-full sm:w-44">
              <label htmlFor="project-type-select" className="sr-only">Project type</label>
              <div className="relative">
                <select
                  id="project-type-select"
                  value={projectType}
                  onChange={(event) => onProjectTypeChange(event.target.value)}
                  disabled={isLoading}
                  className="h-10 w-full appearance-none rounded-lg border border-[#E1E3E1] bg-[#FAFAFA] pl-3 pr-9 text-left text-sm text-[#222222] transition hover:border-[#C4C8C4] focus-visible:border-[#111111] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {PROJECT_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#666666]" aria-hidden="true" />
              </div>
            </div>

            <button
              type="button"
              onClick={handleLoadSampleClick}
              disabled={isLoading}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E1E3E1] bg-white px-3.5 text-sm font-medium text-[#414541] transition hover:border-[#BFC4BF] hover:bg-[#FAFAFA] hover:text-[#111111] disabled:opacity-50"
            >
              <FileText className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
              Load sample request
            </button>

            <button
              type="button"
              onClick={handleClearClick}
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

      {!hasAnalysis && !isLoading && (
        <div className="mx-auto mt-1 max-w-5xl border-y border-[#E8E8E6] py-4 sm:py-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
            <div className="sm:w-[48%]">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#777A76]">
                Example <span className="px-1 text-[#B0B1AD]">/</span> Clinic website
              </p>
              <blockquote className="max-w-xl text-[15px] leading-relaxed tracking-[-0.015em] text-[#292B29] sm:text-base">
                “Patients should be able to <span className="decoration-[#B7C4B8] decoration-2 underline underline-offset-[3px]">book appointments online</span>.”
              </blockquote>
            </div>

            <div className="space-y-2.5 border-t border-[#E8E8E6] pt-3 sm:flex-1 sm:space-y-3 sm:border-l sm:border-t-0 sm:pl-7 sm:pt-0">
              <div className="flex items-baseline gap-3">
                <span className="w-[5.5rem] shrink-0 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#687268]">Captured</span>
                <p className="text-[13px] font-medium text-[#292B29]">Online appointment booking</p>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="w-[5.5rem] shrink-0 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#777A76]">To clarify</span>
                <p className="text-[13px] leading-relaxed text-[#5D625D]">Should bookings sync with the clinic calendar?</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
