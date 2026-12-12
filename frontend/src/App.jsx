import { useEffect, useMemo, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import {
  analyzeRequest,
  MAX_REQUEST_LENGTH,
  SAMPLE_CLIENT_REQUEST,
} from './api/analysisClient';
import ConfirmDialog from './components/ConfirmDialog';
import CopyActionsBar from './components/CopyActionsBar';
import DeliverablesSection from './components/DeliverablesSection';
import EditableBriefSection from './components/EditableBriefSection';
import ExecutiveSummaryPanel from './components/ExecutiveSummaryPanel';
import GapsAndQuestionsSection from './components/GapsAndQuestionsSection';
import PropertiesPanel from './components/PropertiesPanel';
import RequestForm from './components/RequestForm';
import RequirementsSection from './components/RequirementsSection';
import Sidebar from './components/Sidebar';
import WorkspaceHeader from './components/WorkspaceHeader';
import {
  applySynchronisedBrief,
  computeDerivedBriefFields,
  normalizeAnalysisState,
  recalculateCounts,
  syncDeliverablesFromRequirements,
} from './utils/stateSync';

export default function App() {
  const [rawText, setRawText] = useState('');
  const [projectType, setProjectType] = useState('AUTO_DETECT');
  const [isLoading, setIsLoading] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [apiError, setApiError] = useState('');
  const [originalAnalysis, setOriginalAnalysis] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [editedBriefFields, setEditedBriefFields] = useState({});
  const [staleBriefFields, setStaleBriefFields] = useState({});

  const [activeSection, setActiveSection] = useState('overview');
  const [selectedItem, setSelectedItem] = useState(null);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const navLockUntilRef = useRef(0);

  useEffect(() => {
    if (!analysis || typeof window === 'undefined' || typeof document === 'undefined') {
      return undefined;
    }

    const sectionPairs = [
      ['overview', 'overview-section'],
      ['requirements', 'requirements-section'],
      ['missing', 'missing-section'],
      ['questions', 'questions-section'],
      ['deliverables', 'deliverables-section'],
      ['brief', 'brief-section'],
    ];

    const updateActiveFromScroll = () => {
      if (Date.now() < navLockUntilRef.current) {
        return;
      }

      const headerEl = document.querySelector('header');
      const headerHeight = headerEl ? headerEl.getBoundingClientRect().height : 56;
      const anchorOffset = Math.max(headerHeight + 96, Math.round(window.innerHeight * 0.28));

      const docEl = document.documentElement;
      if (docEl && docEl.scrollHeight > window.innerHeight && window.innerHeight + window.scrollY >= docEl.scrollHeight - 24) {
        const briefEl = document.getElementById('brief-section');
        if (briefEl && briefEl.getBoundingClientRect().top < window.innerHeight * 0.85) {
          setActiveSection('brief');
          return;
        }
      }

      let current = 'overview';
      for (const [sectionId, elementId] of sectionPairs) {
        const el = document.getElementById(elementId);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= anchorOffset) {
          current = sectionId;
        }
      }
      setActiveSection(current);
    };

    window.addEventListener('scroll', updateActiveFromScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateActiveFromScroll);
    };
  }, [analysis]);

  const counts = useMemo(
    () => (analysis ? recalculateCounts(analysis.requirements) : null),
    [analysis]
  );

  const highlightedSpan = useMemo(() => {
    if (
      selectedItem?.type === 'requirement' &&
      analysis?.requirements?.[selectedItem.index]?.sourceEvidence
    ) {
      return analysis.requirements[selectedItem.index].sourceEvidence;
    }
    return null;
  }, [analysis, selectedItem]);

  const synchroniseState = (nextRequirements, nextQuestions, nextDeliverables, baseEditedFields = editedBriefFields) => {
    if (!analysis) return;
    const derived = computeDerivedBriefFields({
      requirements: nextRequirements,
      missingChecklist: analysis.missingInformationChecklist,
      clarificationQuestions: nextQuestions,
      deliverablesChecklist: nextDeliverables,
      originalBrief: originalAnalysis?.brief || analysis.brief,
    });
    const { brief: nextBrief, staleBriefFields: nextStale } = applySynchronisedBrief(
      analysis.brief,
      derived,
      baseEditedFields,
      staleBriefFields
    );
    setStaleBriefFields(nextStale);
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            requirements: nextRequirements,
            clarificationQuestions: nextQuestions,
            deliverablesChecklist: nextDeliverables,
            brief: nextBrief,
          }
        : prev
    );
  };

  const handleSubmit = async () => {
    setValidationError('');
    setApiError('');

    if (!rawText || !rawText.trim()) {
      setValidationError('Please enter a client request before running analysis.');
      return;
    }
    if (rawText.length > MAX_REQUEST_LENGTH) {
      setValidationError(`Request text must not exceed ${MAX_REQUEST_LENGTH.toLocaleString()} characters.`);
      return;
    }

    setOriginalAnalysis(null);
    setAnalysis(null);
    setEditedBriefFields({});
    setStaleBriefFields({});
    setSelectedItem(null);
    setActiveSection('overview');
    setIsLoading(true);
    try {
      // Pass rawText verbatim without trimming or modifying offsets.
      const result = await analyzeRequest({ rawText, projectType });
      const { originalAnalysis: snapshot, currentAnalysis } = normalizeAnalysisState(result);
      setOriginalAnalysis(snapshot);
      setAnalysis(currentAnalysis);
    } catch (error) {
      setApiError(error?.message || 'An unexpected error occurred during analysis.');
    } finally {
      setIsLoading(false);
    }
  };

  const performClear = () => {
    setRawText('');
    setProjectType('AUTO_DETECT');
    setValidationError('');
    setApiError('');
  };

  const handleClear = () => {
    if (rawText.trim()) {
      setConfirmState({
        title: 'Clear entered request text?',
        message: 'All text currently in the Original Client Message field will be removed.',
        confirmLabel: 'Clear request',
        tone: 'warning',
        onConfirm: () => {
          setConfirmState(null);
          performClear();
        },
      });
      return;
    }
    performClear();
  };

  const performReset = () => {
    setOriginalAnalysis(null);
    setAnalysis(null);
    setEditedBriefFields({});
    setStaleBriefFields({});
    setSelectedItem(null);
    setActiveSection('overview');
    setIsInspectorOpen(false);
    setRawText('');
    setProjectType('AUTO_DETECT');
    setValidationError('');
    setApiError('');
    if (typeof document !== 'undefined') {
      document.getElementById('client-request-textarea')?.focus();
    }
  };

  const handleReset = () => {
    if (analysis || rawText.trim()) {
      setConfirmState({
        title: 'Start a new analysis?',
        message: 'This clears the current client request, extracted findings, and any unsaved Project Brief edits.',
        confirmLabel: 'Start new analysis',
        tone: 'danger',
        onConfirm: () => {
          setConfirmState(null);
          performReset();
        },
      });
      return;
    }
    performReset();
  };

  const performLoadSample = () => {
    setRawText(SAMPLE_CLIENT_REQUEST);
    setValidationError('');
    setApiError('');
  };

  const handleLoadSample = () => {
    if (rawText.trim() && rawText !== SAMPLE_CLIENT_REQUEST) {
      setConfirmState({
        title: 'Replace current request with sample text?',
        message: 'Your current client request text will be overwritten by the sample request.',
        confirmLabel: 'Load sample',
        tone: 'warning',
        onConfirm: () => {
          setConfirmState(null);
          performLoadSample();
        },
      });
      return;
    }
    performLoadSample();
  };

  const handleNavigateSection = (sectionId, elementId) => {
    navLockUntilRef.current = Date.now() + 700;
    setActiveSection(sectionId);
    if (sectionId === 'overview') {
      setSelectedItem(null);
    }
    if (typeof document !== 'undefined') {
      const el = document.getElementById(elementId);
      if (el) {
        const headerEl = document.querySelector('header');
        const offset = (headerEl ? headerEl.getBoundingClientRect().height : 56) + 20;
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
          const targetTop = el.getBoundingClientRect().top + window.scrollY - offset;
          window.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
        } else {
          el.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
        }
      }
    }
  };

  const handleSelectItem = (type, index, openDrawer = false) => {
    setSelectedItem({ type, index });
    if (type === 'requirement') setActiveSection('requirements');
    if (type === 'question') setActiveSection('questions');
    if (type === 'deliverable') setActiveSection('deliverables');
    if (openDrawer && typeof window !== 'undefined' && window.innerWidth < 1280) {
      setIsInspectorOpen(true);
    }
  };

  const handleUpdateRequirement = (index, newText) => {
    if (!analysis) return;
    const nextRequirements = analysis.requirements.map((item, i) => {
      if (i !== index) return item;
      const textChanged = newText !== item.originalRequirement;
      return {
        ...item,
        requirement: newText,
        userEditedText: textChanged,
        userEdited: textChanged || item.userReclassified,
        editReviewed: false,
      };
    });
    const nextDeliverables = syncDeliverablesFromRequirements(analysis.deliverablesChecklist, nextRequirements);
    synchroniseState(nextRequirements, analysis.clarificationQuestions, nextDeliverables);
  };

  const handleReclassifyRequirement = (index, newClassification) => {
    if (!analysis) return;
    const nextRequirements = analysis.requirements.map((item, i) => {
      if (i !== index) return item;
      const reclassified = newClassification !== (item.originalClassification || item.classification);
      // Preserve authoritative Source Integrity Gate metadata and original classification immutably.
      return {
        ...item,
        originalClassification: item.originalClassification || item.classification,
        classification: newClassification,
        userReclassified: reclassified,
        userEdited: item.userEditedText || reclassified,
        editReviewed: false,
      };
    });
    const nextDeliverables = syncDeliverablesFromRequirements(analysis.deliverablesChecklist, nextRequirements);
    synchroniseState(nextRequirements, analysis.clarificationQuestions, nextDeliverables);
  };

  const handleToggleEditReviewed = (index) => {
    if (!analysis) return;
    const nextRequirements = analysis.requirements.map((item, i) =>
      i === index ? { ...item, editReviewed: !item.editReviewed } : item
    );
    synchroniseState(nextRequirements, analysis.clarificationQuestions, analysis.deliverablesChecklist);
  };

  const handleRemoveRequirement = (index) => {
    if (!analysis) return;
    if (selectedItem?.type === 'requirement') {
      if (selectedItem.index === index) setSelectedItem(null);
      else if (selectedItem.index > index) setSelectedItem({ type: 'requirement', index: selectedItem.index - 1 });
    }
    const nextRequirements = analysis.requirements.filter((_, i) => i !== index);
    const nextDeliverables = syncDeliverablesFromRequirements(analysis.deliverablesChecklist, nextRequirements);
    synchroniseState(nextRequirements, analysis.clarificationQuestions, nextDeliverables);
  };

  const handleUpdateQuestion = (index, newQuestion) => {
    if (!analysis) return;
    const nextQuestions = analysis.clarificationQuestions.map((q, i) =>
      i === index ? { ...q, question: newQuestion, userEdited: true } : q
    );
    synchroniseState(analysis.requirements, nextQuestions, analysis.deliverablesChecklist);
  };

  const handleRemoveQuestion = (index) => {
    if (!analysis) return;
    if (selectedItem?.type === 'question') {
      if (selectedItem.index === index) setSelectedItem(null);
      else if (selectedItem.index > index) setSelectedItem({ type: 'question', index: selectedItem.index - 1 });
    }
    const nextQuestions = analysis.clarificationQuestions.filter((_, i) => i !== index);
    synchroniseState(analysis.requirements, nextQuestions, analysis.deliverablesChecklist);
  };

  const handleUpdateBrief = (fieldName, updatedBrief) => {
    setEditedBriefFields((prev) => ({ ...prev, [fieldName]: true }));
    setStaleBriefFields((prev) => {
      if (!prev[fieldName]) return prev;
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
    setAnalysis((prev) => (prev ? { ...prev, brief: updatedBrief } : prev));
  };

  const handleSyncBriefField = (fieldName) => {
    if (!analysis) return;
    const derived = computeDerivedBriefFields({
      requirements: analysis.requirements,
      missingChecklist: analysis.missingInformationChecklist,
      clarificationQuestions: analysis.clarificationQuestions,
      deliverablesChecklist: analysis.deliverablesChecklist,
      originalBrief: originalAnalysis?.brief || analysis.brief,
    });
    if (!(fieldName in derived)) return;
    setEditedBriefFields((prev) => {
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
    setStaleBriefFields((prev) => {
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
    setAnalysis((prev) => (prev ? { ...prev, brief: { ...prev.brief, [fieldName]: derived[fieldName] } } : prev));
  };

  const handleSyncAllStaleBriefFields = () => {
    if (!analysis) return;
    const derived = computeDerivedBriefFields({
      requirements: analysis.requirements,
      missingChecklist: analysis.missingInformationChecklist,
      clarificationQuestions: analysis.clarificationQuestions,
      deliverablesChecklist: analysis.deliverablesChecklist,
      originalBrief: originalAnalysis?.brief || analysis.brief,
    });
    const staleKeys = Object.keys(staleBriefFields).filter((k) => staleBriefFields[k]);
    const nextBrief = { ...analysis.brief };
    const nextEdited = { ...editedBriefFields };
    for (const key of staleKeys) {
      if (key in derived) {
        nextBrief[key] = derived[key];
        delete nextEdited[key];
      }
    }
    setEditedBriefFields(nextEdited);
    setStaleBriefFields({});
    setAnalysis((prev) => (prev ? { ...prev, brief: nextBrief } : prev));
  };

  const handleToggleDeliverable = (index) => {
    if (!analysis) return;
    const nextDeliverables = analysis.deliverablesChecklist.map((item, i) =>
      i === index ? { ...item, completed: !item.completed, userEdited: true } : item
    );
    synchroniseState(analysis.requirements, analysis.clarificationQuestions, nextDeliverables);
  };

  const handleUpdateDeliverableTitle = (index, title) => {
    if (!analysis) return;
    const nextDeliverables = analysis.deliverablesChecklist.map((item, i) =>
      i === index ? { ...item, title, userEdited: true, needsSyncReview: false } : item
    );
    synchroniseState(analysis.requirements, analysis.clarificationQuestions, nextDeliverables);
  };

  const handleUpdateDeliverable = (index, description) => {
    if (!analysis) return;
    const nextDeliverables = analysis.deliverablesChecklist.map((item, i) =>
      i === index ? { ...item, description, userEdited: true, needsSyncReview: false } : item
    );
    synchroniseState(analysis.requirements, analysis.clarificationQuestions, nextDeliverables);
  };

  const handleUpdateDeliverableStatus = (index, status) => {
    if (!analysis) return;
    const nextDeliverables = analysis.deliverablesChecklist.map((item, i) =>
      i === index ? { ...item, status, userEdited: true, needsSyncReview: false } : item
    );
    synchroniseState(analysis.requirements, analysis.clarificationQuestions, nextDeliverables);
  };

  const handleAddDeliverable = (description) => {
    if (!analysis) return;
    const nextItem = {
      id: `del-custom-${Date.now()}`,
      title: description,
      description,
      sourceRequirementOrReason: 'Added by reviewer',
      status: 'To be confirmed',
      relatedClarification: null,
      completed: false,
      includedFunctionalFeatures: [],
      userEdited: true,
      userCreated: true,
      needsSyncReview: false,
      sourceRequirementRemoved: false,
    };
    const nextDeliverables = [...analysis.deliverablesChecklist, nextItem];
    synchroniseState(analysis.requirements, analysis.clarificationQuestions, nextDeliverables);
  };

  const handleRemoveDeliverable = (index) => {
    if (!analysis) return;
    if (selectedItem?.type === 'deliverable') {
      if (selectedItem.index === index) setSelectedItem(null);
      else if (selectedItem.index > index) setSelectedItem({ type: 'deliverable', index: selectedItem.index - 1 });
    }
    const nextDeliverables = analysis.deliverablesChecklist.filter((_, i) => i !== index);
    synchroniseState(analysis.requirements, analysis.clarificationQuestions, nextDeliverables);
  };

  return (
    <div className="min-h-screen bg-[#F7F8FC] text-[#202939] lg:flex">
      <Sidebar
        hasAnalysis={Boolean(analysis)}
        activeSection={activeSection}
        counts={counts}
        missingCount={analysis?.missingInformationChecklist?.length ?? null}
        questionsCount={analysis?.clarificationQuestions?.length ?? null}
        deliverablesCount={analysis?.deliverablesChecklist?.length ?? null}
        onNavigate={handleNavigateSection}
        onNewAnalysis={handleReset}
        isMobileOpen={isMobileNavOpen}
        onCloseMobile={() => setIsMobileNavOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <WorkspaceHeader
          analysis={analysis}
          onOpenMobileNav={() => setIsMobileNavOpen(true)}
          onOpenInspector={() => setIsInspectorOpen(true)}
          onReset={handleReset}
        />

        <div className="flex min-w-0 flex-1">
          <main className="min-w-0 flex-1 space-y-5 p-4 sm:p-5 lg:p-6">
            <RequestForm
              rawText={rawText}
              onRawTextChange={(val) => {
                setRawText(val);
                if (validationError) setValidationError('');
              }}
              projectType={projectType}
              onProjectTypeChange={setProjectType}
              onSubmit={handleSubmit}
              onClear={handleClear}
              onLoadSample={handleLoadSample}
              isLoading={isLoading}
              validationError={validationError}
              apiError={apiError}
            />

            {!analysis && !isLoading && (
              <section
                aria-label="How BriefReady works"
                className="grid grid-cols-1 divide-y divide-[#E5E7EB] rounded-xl border border-[#E5E7EB] bg-white shadow-2xs md:grid-cols-3 md:divide-x md:divide-y-0"
              >
                <div className="p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#4F4EC0]">1. Capture Input</p>
                  <p className="mt-1 text-sm font-semibold text-[#202939]">Preserve verbatim client text</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#475467]">
                    Keep the client&apos;s exact wording untouched so every confirmed or unclear finding maps back to real
                    source positions.
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#4F4EC0]">2. Verify Evidence</p>
                  <p className="mt-1 text-sm font-semibold text-[#202939]">Deterministic Source Integrity Gate</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#475467]">
                    Separates Confirmed, Unclear, and Missing requirements, checks exact quotations, and flags context
                    gaps.
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#4F4EC0]">3. Review &amp; Export</p>
                  <p className="mt-1 text-sm font-semibold text-[#202939]">Inspect properties, brief &amp; deliverables</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#475467]">
                    Refine prioritised questions, edit the 15-section brief, manage deliverables, and copy outputs cleanly.
                  </p>
                </div>
              </section>
            )}

            {analysis && (
              <div className="space-y-5" aria-live="polite">
                <div className="rounded-lg border border-amber-200 bg-[#FFF2D6]/65 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950">
                  <div className="flex items-start gap-2">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                    <p>
                      {analysis.humanReviewNotice ||
                        'Human review required: Review and edit all extracted findings, classifications, and brief fields before sharing with a client.'}
                    </p>
                  </div>
                </div>

                <CopyActionsBar analysis={analysis} />

                <ExecutiveSummaryPanel
                  analysis={analysis}
                  counts={counts}
                  highlightedSpan={highlightedSpan}
                />

                <RequirementsSection
                  requirements={analysis.requirements}
                  counts={counts}
                  selectedIndex={selectedItem?.type === 'requirement' ? selectedItem.index : null}
                  onSelectRequirement={(idx) => handleSelectItem('requirement', idx)}
                  onInspectRequirement={(idx) => handleSelectItem('requirement', idx, true)}
                  onUpdateRequirement={handleUpdateRequirement}
                  onReclassifyRequirement={handleReclassifyRequirement}
                  onToggleEditReviewed={handleToggleEditReviewed}
                  onRemoveRequirement={handleRemoveRequirement}
                />

                <GapsAndQuestionsSection
                  vagueExpressions={analysis.vagueExpressions}
                  missingChecklist={analysis.missingInformationChecklist}
                  clarificationQuestions={analysis.clarificationQuestions}
                  selectedQuestionIndex={selectedItem?.type === 'question' ? selectedItem.index : null}
                  onSelectQuestion={(idx) => handleSelectItem('question', idx)}
                  onInspectQuestion={(idx) => handleSelectItem('question', idx, true)}
                  onUpdateQuestion={handleUpdateQuestion}
                  onRemoveQuestion={handleRemoveQuestion}
                />

                <DeliverablesSection
                  deliverables={analysis.deliverablesChecklist}
                  selectedIndex={selectedItem?.type === 'deliverable' ? selectedItem.index : null}
                  onSelectDeliverable={(idx) => handleSelectItem('deliverable', idx)}
                  onInspectDeliverable={(idx) => handleSelectItem('deliverable', idx, true)}
                  onToggleDeliverable={handleToggleDeliverable}
                  onUpdateDeliverableTitle={handleUpdateDeliverableTitle}
                  onUpdateDeliverable={handleUpdateDeliverable}
                  onUpdateDeliverableStatus={handleUpdateDeliverableStatus}
                  onAddDeliverable={handleAddDeliverable}
                  onRemoveDeliverable={handleRemoveDeliverable}
                />

                <EditableBriefSection
                  brief={analysis.brief}
                  resolvedProjectType={analysis.resolvedProjectType}
                  editedFields={editedBriefFields}
                  staleFields={staleBriefFields}
                  onUpdateBrief={handleUpdateBrief}
                  onSyncField={handleSyncBriefField}
                  onSyncAllStale={handleSyncAllStaleBriefFields}
                />
              </div>
            )}
          </main>

          <PropertiesPanel
            analysis={analysis}
            counts={counts}
            selectedItem={selectedItem}
            onClearSelection={() => setSelectedItem(null)}
            onSelectQuestion={(idx) => handleSelectItem('question', idx)}
            onUpdateRequirement={handleUpdateRequirement}
            onReclassifyRequirement={handleReclassifyRequirement}
            onToggleEditReviewed={handleToggleEditReviewed}
            onRemoveRequirement={handleRemoveRequirement}
            onUpdateQuestion={handleUpdateQuestion}
            onRemoveQuestion={handleRemoveQuestion}
            onUpdateDeliverableTitle={handleUpdateDeliverableTitle}
            onUpdateDeliverable={handleUpdateDeliverable}
            onUpdateDeliverableStatus={handleUpdateDeliverableStatus}
            onToggleDeliverable={handleToggleDeliverable}
            onRemoveDeliverable={handleRemoveDeliverable}
            isDrawerOpen={isInspectorOpen}
            onCloseDrawer={() => setIsInspectorOpen(false)}
          />
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        tone={confirmState?.tone || 'warning'}
        onConfirm={() => confirmState?.onConfirm?.()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
