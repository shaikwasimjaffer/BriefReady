import { useMemo, useState } from 'react';
import { FileCheck2, Info, ShieldCheck } from 'lucide-react';
import {
  analyzeRequest,
  MAX_REQUEST_LENGTH,
  SAMPLE_CLIENT_REQUEST,
} from './api/analysisClient';
import CopyActionsBar from './components/CopyActionsBar';
import DeliverablesSection from './components/DeliverablesSection';
import EditableBriefSection from './components/EditableBriefSection';
import GapsAndQuestionsSection from './components/GapsAndQuestionsSection';
import RequestForm from './components/RequestForm';
import RequirementsSection from './components/RequirementsSection';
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

  const counts = useMemo(
    () => (analysis ? recalculateCounts(analysis.requirements) : null),
    [analysis]
  );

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

  const handleClear = () => {
    setRawText('');
    setProjectType('AUTO_DETECT');
    setValidationError('');
    setApiError('');
  };

  const handleReset = () => {
    setOriginalAnalysis(null);
    setAnalysis(null);
    setEditedBriefFields({});
    setStaleBriefFields({});
    setRawText('');
    setProjectType('AUTO_DETECT');
    setValidationError('');
    setApiError('');
  };

  const handleLoadSample = () => {
    setRawText(SAMPLE_CLIENT_REQUEST);
    setValidationError('');
    setApiError('');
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
    const nextDeliverables = analysis.deliverablesChecklist.filter((_, i) => i !== index);
    synchroniseState(analysis.requirements, analysis.clarificationQuestions, nextDeliverables);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
              <FileCheck2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-slate-900">BriefReady</h1>
              <p className="text-xs text-slate-600">
                Evidence-grounded project requirement review for freelancers and small teams
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span>Stateless &bull; Source Integrity Gate</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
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
            className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">1. Provide Request</p>
              <p className="mt-1 text-sm font-medium text-slate-900">Paste client message verbatim</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Keep the client&apos;s exact wording intact so every confirmed or unclear claim can be checked against
                the original text.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">2. Verify Evidence</p>
              <p className="mt-1 text-sm font-medium text-slate-900">Deterministic Source Integrity Gate</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Separates Confirmed, Unclear, and Missing requirements, checks exact quotations, and flags gaps by
                project type.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">3. Review &amp; Copy</p>
              <p className="mt-1 text-sm font-medium text-slate-900">Edit brief, questions &amp; deliverables</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Refine prioritised client questions, edit the 15-section brief, manage deliverables, and copy results to
                clipboard.
              </p>
            </div>
          </section>
        )}

        {analysis && (
          <div className="space-y-6" aria-live="polite">
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950">
              <div className="flex items-start gap-2.5">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <p>
                  {analysis.humanReviewNotice ||
                    'Human review required: Review and edit all extracted findings, classifications, and brief fields before sharing with a client.'}
                </p>
              </div>
            </div>

            <CopyActionsBar analysis={analysis} onReset={handleReset} />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section
                aria-labelledby="original-request-heading"
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <h3 id="original-request-heading" className="text-base font-semibold text-slate-900">
                    Original Client Request
                  </h3>
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {analysis.resolvedProjectType} ({analysis.projectTypeConfidence})
                  </span>
                </div>
                <pre className="mt-3 max-h-60 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-3.5 font-sans text-sm leading-relaxed text-slate-800">
                  {analysis.originalRequest}
                </pre>
                <p className="mt-2.5 text-xs text-slate-600">{analysis.projectTypeRationale}</p>
              </section>

              <section
                aria-labelledby="executive-summary-heading"
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
              >
                <div className="border-b border-slate-200 pb-3">
                  <h3 id="executive-summary-heading" className="text-base font-semibold text-slate-900">
                    Executive Summary
                  </h3>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-800">{analysis.executiveSummary}</p>
                {counts && (
                  <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center">
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-2">
                      <dt className="text-[11px] font-medium text-emerald-800">Confirmed</dt>
                      <dd className="text-lg font-semibold text-emerald-900">{counts.confirmed}</dd>
                    </div>
                    <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-2">
                      <dt className="text-[11px] font-medium text-amber-800">Unclear</dt>
                      <dd className="text-lg font-semibold text-amber-900">{counts.unclear}</dd>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-100 p-2">
                      <dt className="text-[11px] font-medium text-slate-700">Missing</dt>
                      <dd className="text-lg font-semibold text-slate-900">{counts.missing}</dd>
                    </div>
                  </dl>
                )}
                <p className="mt-2.5 text-[11px] text-slate-500">
                  Requirement counts reflect current requirements ({analysis.missingInformationChecklist.length}{' '}
                  additional deterministic project-type checks appear in the checklist below).
                </p>
              </section>
            </div>

            <RequirementsSection
              requirements={analysis.requirements}
              counts={counts}
              onUpdateRequirement={handleUpdateRequirement}
              onReclassifyRequirement={handleReclassifyRequirement}
              onToggleEditReviewed={handleToggleEditReviewed}
              onRemoveRequirement={handleRemoveRequirement}
            />

            <GapsAndQuestionsSection
              vagueExpressions={analysis.vagueExpressions}
              missingChecklist={analysis.missingInformationChecklist}
              clarificationQuestions={analysis.clarificationQuestions}
              onUpdateQuestion={handleUpdateQuestion}
              onRemoveQuestion={handleRemoveQuestion}
            />

            <EditableBriefSection
              brief={analysis.brief}
              editedFields={editedBriefFields}
              staleFields={staleBriefFields}
              onUpdateBrief={handleUpdateBrief}
              onSyncField={handleSyncBriefField}
              onSyncAllStale={handleSyncAllStaleBriefFields}
            />

            <DeliverablesSection
              deliverables={analysis.deliverablesChecklist}
              onToggleDeliverable={handleToggleDeliverable}
              onUpdateDeliverableTitle={handleUpdateDeliverableTitle}
              onUpdateDeliverable={handleUpdateDeliverable}
              onUpdateDeliverableStatus={handleUpdateDeliverableStatus}
              onAddDeliverable={handleAddDeliverable}
              onRemoveDeliverable={handleRemoveDeliverable}
            />
          </div>
        )}
      </main>
    </div>
  );
}
