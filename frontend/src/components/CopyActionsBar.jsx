import { useState } from 'react';
import { Check, Copy, RotateCcw } from 'lucide-react';
import { copyTextToClipboard } from '../utils/clipboard';
import {
  formatClarificationQuestionsMarkdown,
  formatDeliverablesMarkdown,
  formatFullAnalysisMarkdown,
  formatProjectBriefMarkdown,
  formatRequirementsMarkdown,
} from '../utils/formatters';

export default function CopyActionsBar({ analysis, onReset }) {
  const [copiedKey, setCopiedKey] = useState(null);
  const [copyError, setCopyError] = useState('');

  const handleCopy = async (key, text) => {
    setCopyError('');
    const success = await copyTextToClipboard(text);
    if (success) {
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2000);
    } else {
      setCopyError('Clipboard access was blocked by the browser.');
    }
  };

  const actions = [
    {
      key: 'brief',
      label: 'Copy Project Brief',
      getText: () => formatProjectBriefMarkdown(analysis.brief),
    },
    {
      key: 'requirements',
      label: 'Copy Requirements',
      getText: () => formatRequirementsMarkdown(analysis.requirements),
    },
    {
      key: 'questions',
      label: 'Copy Questions',
      getText: () => formatClarificationQuestionsMarkdown(analysis.clarificationQuestions),
    },
    {
      key: 'deliverables',
      label: 'Copy Deliverables',
      getText: () => formatDeliverablesMarkdown(analysis.deliverablesChecklist),
    },
    {
      key: 'full',
      label: 'Copy Full Analysis',
      getText: () => formatFullAnalysisMarkdown(analysis),
    },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {actions.map((action) => {
            const isCopied = copiedKey === action.key;
            return (
              <button
                key={action.key}
                type="button"
                onClick={() => handleCopy(action.key, action.getText())}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-slate-900 ${
                  isCopied
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {isCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    {action.label}
                  </>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          New Analysis
        </button>
      </div>
      {copyError && <p className="mt-2 text-xs text-rose-600">{copyError}</p>}
    </div>
  );
}
