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
    <div className="rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 shadow-2xs">
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {actions.map((action) => {
            const isCopied = copiedKey === action.key;
            const isPrimary = action.key === 'full';
            return (
              <button
                key={action.key}
                type="button"
                onClick={() => handleCopy(action.key, action.getText())}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-[#7776D8]/40 ${
                  isCopied
                    ? 'border-emerald-200 bg-[#DFF4E8] text-emerald-900'
                    : isPrimary
                      ? 'border-[#7776D8]/40 bg-[#F0F0FF] text-[#4F4EC0] hover:bg-[#E7E7FF]'
                      : 'border-[#E5E7EB] bg-white text-[#202939] hover:bg-[#F7F8FC]'
                }`}
              >
                {isCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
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
          className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start whitespace-nowrap rounded-md border border-[#E5E7EB] bg-[#F7F8FC] px-2.5 py-1 text-xs font-medium text-[#667085] transition hover:bg-slate-100 hover:text-[#202939] focus:outline-none focus:ring-2 focus:ring-[#7776D8]/40 lg:self-center"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          New Analysis
        </button>
      </div>
      {copyError && <p className="mt-2 text-xs text-rose-600">{copyError}</p>}
    </div>
  );
}
