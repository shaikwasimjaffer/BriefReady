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
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="request-form-heading" className="text-lg font-semibold text-slate-900">
            Client Request Input
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Paste the client&apos;s message verbatim. BriefReady preserves the exact text for source verification.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLoadSample}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:opacity-50"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Load sample request
          </button>
          <button
            type="button"
            onClick={onClear}
            disabled={isLoading || (!rawText && projectType === 'AUTO_DETECT')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:opacity-50"
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            Clear request
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="client-request-textarea" className="text-sm font-medium text-slate-800">
              Original Client Message
            </label>
            <span
              className={`text-xs font-mono ${isOverLimit ? 'font-semibold text-rose-600' : 'text-slate-500'}`}
              aria-live="polite"
            >
              {charCount.toLocaleString()} / {MAX_REQUEST_LENGTH.toLocaleString()} chars
            </span>
          </div>
          <textarea
            id="client-request-textarea"
            rows={7}
            value={rawText}
            onChange={(e) => onRawTextChange(e.target.value)}
            disabled={isLoading}
            placeholder="Example: Hi! We need a modern website built quickly for our clinic. Patients should be able to book appointments online and see our services and team. It needs to be mobile-friendly and easy to use."
            className="w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:cursor-not-allowed disabled:opacity-60"
          />
          {validationError && (
            <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-rose-600">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {validationError}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full sm:max-w-xs">
            <label htmlFor="project-type-select" className="mb-1.5 block text-sm font-medium text-slate-800">
              Project Category
            </label>
            <select
              id="project-type-select"
              value={projectType}
              onChange={(e) => onProjectTypeChange(e.target.value)}
              disabled={isLoading}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:opacity-60"
            >
              {PROJECT_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Analyzing Request...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Analyze Request
              </>
            )}
          </button>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            <p>
              <span className="font-medium text-slate-800">External AI Processing Disclosure:</span> Submitted request
              text is sent to the configured external AI provider (Google Gemini via the BriefReady backend) for
              structured extraction. Do not submit sensitive credentials or regulated personal data. Requests are not
              stored in a database.
            </p>
          </div>
        </div>

        {apiError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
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
                className="self-start rounded-md border border-rose-300 bg-white px-3 py-1 text-xs font-medium text-rose-800 transition hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-700 sm:self-center"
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
