import { useState } from 'react';
import { Check, Copy, FileDown, PlugZap } from 'lucide-react';
import { copyTextToClipboard } from '../utils/clipboard';
import {
  formatClarificationQuestionsMarkdown,
  formatDeliverablesMarkdown,
  formatFullAnalysisMarkdown,
  formatProjectBriefMarkdown,
  formatRequirementsMarkdown,
} from '../utils/formatters';

export default function CopyActionsBar({ analysis, onOpenExport }) {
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
    <div className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-3 shadow-2xs space-y-2.5">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#596579]">
          Export Markdown
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {actions.map((action) => {
            const isCopied = copiedKey === action.key;
            const isPrimary = action.key === 'full';
            return (
              <button
                key={action.key}
                type="button"
                onClick={() => handleCopy(action.key, action.getText())}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
                  isCopied
                    ? 'border-emerald-200 bg-[#DFF4E8] text-emerald-900'
                    : isPrimary
                      ? 'border-[#5B5AC7] bg-[#5B5AC7] text-white hover:bg-[#4F4EC0]'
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
      </div>

      {onOpenExport && (
        <div className="flex flex-col gap-2 border-t border-[#F0F1F5] pt-2.5 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#596579]">
            Handoff &amp; Trackers
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenExport('documents')}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#F7F8FC] px-2.5 py-1.5 text-xs font-medium text-[#202939] transition hover:bg-[#EFEFFB]"
            >
              <FileDown className="h-3.5 w-3.5 text-[#4F4EC0]" aria-hidden="true" />
              Export PDF / DOCX
            </button>
            <button
              type="button"
              onClick={() => onOpenExport('integrations')}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#F7F8FC] px-2.5 py-1.5 text-xs font-medium text-[#202939] transition hover:bg-[#EFEFFB]"
            >
              <PlugZap className="h-3.5 w-3.5 text-[#4F4EC0]" aria-hidden="true" />
              Push to Jira / Linear
            </button>
          </div>
        </div>
      )}

      {copyError && <p className="mt-2 text-xs text-rose-600">{copyError}</p>}
    </div>
  );
}
