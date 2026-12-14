import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Copy } from 'lucide-react';
import { copyTextToClipboard } from '../utils/clipboard';
import {
  formatClarificationQuestionsMarkdown,
  formatDeliverablesMarkdown,
  formatFullAnalysisMarkdown,
  formatProjectBriefMarkdown,
  formatRequirementsMarkdown,
} from '../utils/formatters';

export default function CopyActionsBar({ analysis }) {
  const [copiedKey, setCopiedKey] = useState(null);
  const [copyError, setCopyError] = useState('');
  const [pendingKey, setPendingKey] = useState(null);

  const detailsRef = useRef(null);
  const timerRef = useRef(null);
  const pendingKeyRef = useRef(null);
  const copySeqRef = useRef(0);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const safeAnalysis = analysis && typeof analysis === 'object' ? analysis : {};

  const handleCopy = async (key, text) => {
    if (pendingKeyRef.current === key) return;
    pendingKeyRef.current = key;
    setPendingKey(key);
    const seq = ++copySeqRef.current;
    setCopyError('');
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    try {
      const success = await copyTextToClipboard(text);
      if (seq !== copySeqRef.current) return;
      if (success) {
        setCopiedKey(key);
        timerRef.current = setTimeout(() => {
          setCopiedKey((current) => (current === key ? null : current));
        }, 2000);
      } else {
        setCopiedKey(null);
        setCopyError('Clipboard access was blocked by the browser.');
      }
    } catch {
      if (seq !== copySeqRef.current) return;
      setCopiedKey(null);
      setCopyError('Clipboard access was blocked by the browser.');
    } finally {
      if (pendingKeyRef.current === key) {
        pendingKeyRef.current = null;
        setPendingKey(null);
      }
    }
  };

  const handleDetailsKeyDown = (event) => {
    if (event.key === 'Escape' && detailsRef.current?.open) {
      detailsRef.current.open = false;
      detailsRef.current.querySelector('summary')?.focus();
    }
  };

  const handleDetailsBlur = (event) => {
    if (pendingKeyRef.current) return;
    if (detailsRef.current && !detailsRef.current.contains(event.relatedTarget)) {
      detailsRef.current.open = false;
    }
  };

  const actions = [
    {
      key: 'brief',
      label: 'Copy Project Brief',
      getText: () => formatProjectBriefMarkdown(safeAnalysis.brief),
    },
    {
      key: 'requirements',
      label: 'Copy Requirements',
      getText: () => formatRequirementsMarkdown(safeAnalysis.requirements),
    },
    {
      key: 'questions',
      label: 'Copy Questions',
      getText: () => formatClarificationQuestionsMarkdown(safeAnalysis.clarificationQuestions),
    },
    {
      key: 'deliverables',
      label: 'Copy Deliverables',
      getText: () => formatDeliverablesMarkdown(safeAnalysis.deliverablesChecklist),
    },
    {
      key: 'full',
      label: 'Copy Full Analysis',
      getText: () => formatFullAnalysisMarkdown(safeAnalysis),
    },
  ];

  return (
    <div className="space-y-2.5 rounded-lg border border-[#E8E8E6] bg-[#FAFAFA] px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#555555]">Quick actions</span>
          {copiedKey && !copyError && (
            <span className="inline-flex items-center gap-1 rounded border border-[#D2D2CF] bg-white px-2 py-0.5 text-[11px] font-medium text-[#111111]">
              <Check className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
              Copied
            </span>
          )}
        </div>
        <details
          ref={detailsRef}
          onKeyDown={handleDetailsKeyDown}
          onBlur={handleDetailsBlur}
          className="relative"
        >
          <summary
            aria-label="Copy formatted project outputs"
            className="inline-flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-md border border-[#E1E3E1] bg-white px-3 py-2 text-xs font-medium text-[#333333] hover:bg-[#F4F4F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] [&::-webkit-details-marker]:hidden"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Copy</span>
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          </summary>
          <div
            role="group"
            aria-label="Copy output actions"
            className="absolute right-0 top-full z-20 mt-1 grid min-w-52 gap-1 rounded-lg border border-[#E1E3E1] bg-white p-1.5 shadow-lg"
          >
            {actions.map((action) => {
              const isCopied = copiedKey === action.key;
              return (
                <button
                  key={action.key}
                  type="button"
                  disabled={pendingKey === action.key}
                  onClick={() => handleCopy(action.key, action.getText())}
                  className={`inline-flex min-h-9 items-center gap-2 rounded-md px-3 py-2 text-left text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] disabled:opacity-60 ${
                    isCopied
                      ? 'bg-[#F1F3F1] font-medium text-[#111111]'
                      : 'text-[#333333] hover:bg-[#F4F4F2]'
                  }`}
                >
                  {isCopied ? (
                    <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 shrink-0 text-[#555555]" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>{isCopied ? 'Copied!' : action.label}</span>
                </button>
              );
            })}
          </div>
        </details>
      </div>

      {copiedKey && !copyError && (
        <span role="status" className="sr-only">
          {`${copiedKey} copied to clipboard.`}
        </span>
      )}

      {copyError && (
        <p role="alert" className="text-xs font-medium text-[#111111]">
          {copyError}
        </p>
      )}
    </div>
  );
}
