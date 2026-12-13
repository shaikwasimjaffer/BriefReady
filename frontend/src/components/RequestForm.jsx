import { AlertCircle, Eraser, FileText, Loader2, ShieldAlert, Sparkles } from 'lucide-react';
import { MAX_REQUEST_LENGTH, PROJECT_TYPE_OPTIONS } from '../api/analysisClient';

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
}) {
  const charCount = rawText.length;
  const isOverLimit = charCount > MAX_REQUEST_LENGTH;

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <section
      aria-labelledby="request-form-heading"
      className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-2xs sm:p-5"
    >
      <div className="flex flex-col gap-2.5 border-b border-[#E5E7EB] pb-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="request-form-heading" className="text-base font-semibold text-[#202939]">
            Client Request Workbench
          </h2>
          <p className="mt-0.5 text-xs text-[#475467]">
            Paste the client&apos;s raw message verbatim. BriefReady preserves every character for evidence verification.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLoadSample}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#202939] transition hover:bg-[#F7F8FC] disabled:opacity-50"
          >
            <FileText className="h-3.5 w-3.5 text-[#596579]" aria-hidden="true" />
            Load sample request
          </button>
          <button
            type="button"
            onClick={onClear}
            disabled={isLoading || (!rawText && projectType === 'AUTO_DETECT')}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#475467] transition hover:bg-[#F7F8FC] hover:text-[#202939] disabled:opacity-50"
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            Clear request
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3.5" noValidate>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="client-request-textarea" className="text-xs font-semibold text-[#202939]">
              Original Client Message
            </label>
            <span
              className={`font-mono text-xs tabular-nums ${
                isOverLimit ? 'font-semibold text-rose-700' : 'text-[#596579]'
              }`}
              aria-live="polite"
            >
              {charCount.toLocaleString()} / {MAX_REQUEST_LENGTH.toLocaleString()} chars
            </span>
          </div>
          <textarea
            id="client-request-textarea"
            rows={5}
            value={rawText}
            onChange={(e) => onRawTextChange(e.target.value)}
            disabled={isLoading}
            placeholder="Describe the client's project request here. Include any requirements, expectations or details they have shared."
            className="w-full rounded-lg border border-[#E5E7EB] bg-[#F7F8FC]/60 px-3 py-2.5 text-sm leading-relaxed text-[#202939] placeholder:text-[#596579] focus:border-[#4F4EC0] focus:bg-white disabled:cursor-not-allowed disabled:opacity-60"
          />
          {validationError && (
            <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-rose-700">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {validationError}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
            <div className="w-full sm:w-60">
              <label htmlFor="project-type-select" className="mb-1 block text-xs font-medium text-[#475467]">
                Project Category
              </label>
              <select
                id="project-type-select"
                value={projectType}
                onChange={(e) => onProjectTypeChange(e.target.value)}
                disabled={isLoading}
                className="w-full rounded-md border border-[#E5E7EB] bg-white px-2.5 py-2 text-xs font-medium text-[#202939] focus:border-[#4F4EC0] disabled:opacity-60"
              >
                {PROJECT_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 pt-1 text-xs text-[#475467] sm:pt-5">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[#596579]" aria-hidden="true" />
              <span>Processed via Gemini API; save anytime into browser-persisted project versions.</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-[#5B5AC7] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#4F4EC0] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Analyzing Request...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Analyze Request
              </>
            )}
          </button>
        </div>

        {apiError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Analysis could not be completed</p>
                  <p className="mt-0.5 text-rose-700">{apiError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onSubmit}
                disabled={isLoading}
                className="self-start rounded-md border border-rose-300 bg-white px-2.5 py-1 text-xs font-medium text-rose-800 transition hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-700 sm:self-center"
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
