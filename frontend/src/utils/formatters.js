function formatList(items) {
  const cleaned = (items || []).map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean);
  if (cleaned.length === 0) {
    return '- To be confirmed.';
  }
  return cleaned.map((item) => `- ${item}`).join('\n');
}

export function formatRequirementsMarkdown(requirements) {
  if (!requirements || requirements.length === 0) {
    return '# Requirements & Source Verification\n\n- None identified.';
  }
  const lines = requirements.map((req) => {
    const hasRange =
      req.sourceEvidence?.sourceStart != null && req.sourceEvidence?.sourceEnd != null;
    const rangeSuffix = hasRange ? ` [${req.sourceEvidence.sourceStart}..${req.sourceEvidence.sourceEnd})` : '';
    const quote = req.sourceEvidence?.sourceQuote
      ? ` | Server Quote: "${req.sourceEvidence.sourceQuote}"${rangeSuffix}`
      : '';
    const isModified = Boolean(req.userEditedText || req.userReclassified || req.userEdited);
    const editedTag = isModified
      ? req.editReviewed
        ? ' [Edited — Reviewed]'
        : ' [Edited — Verification Pending]'
      : '';
    const rawStatus = req.sourceEvidence?.verificationStatus || 'UNKNOWN';
    const verificationLabel = rawStatus === 'NOT_APPLICABLE' ? 'NO QUOTE REQUIRED' : rawStatus;
    const categoryLabel = req.semanticCategory ? ` [${req.semanticCategory}]` : '';
    return `- [${req.classification}] (${verificationLabel})${categoryLabel}${editedTag} ${req.requirement} — ${req.reason || ''}${quote}`;
  });
  return ['# Requirements & Source Verification', '', ...lines].join('\n');
}

export function formatProjectBriefMarkdown(rawBrief) {
  const brief = rawBrief && typeof rawBrief === 'object' ? rawBrief : {};
  return [
    '# Project Brief',
    '',
    '## 1. Project Overview',
    brief.projectOverview || 'To be confirmed.',
    '',
    '## 2. Project Objective',
    brief.projectObjective || 'To be confirmed.',
    '',
    '## 3. Target Users',
    brief.targetUsers || 'To be confirmed.',
    '',
    '## 4. Confirmed Requirements',
    formatList(brief.confirmedRequirements),
    '',
    '## 5. Unclear Requirements',
    formatList(brief.unclearRequirements),
    '',
    '## 6. Missing Information',
    formatList(brief.missingInformation),
    '',
    '## 7. Functional Requirements',
    formatList(brief.functionalRequirements),
    '',
    '## 8. Design & Non-Functional Requirements',
    formatList(brief.nonFunctionalRequirements),
    '',
    '## 9. Technical Constraints',
    formatList(brief.technicalConstraints),
    '',
    '## 10. Deliverables',
    formatList(brief.deliverables),
    '',
    '## 11. Dependencies & Content Responsibilities',
    formatList(brief.dependencies),
    '',
    '## 12. Clarification Questions',
    formatList(brief.clarificationQuestions),
    '',
    '## 13. Assumptions Requiring Confirmation',
    formatList(brief.assumptionsRequiringConfirmation),
    '',
    '## 14. Acceptance Criteria',
    brief.acceptanceCriteria || 'To be confirmed.',
    '',
    '## 15. Open Decisions',
    formatList(brief.openDecisions),
    '',
    '## Timeline and Milestones',
    brief.timelineAndMilestones || 'To be confirmed.',
  ].join('\n');
}

export function formatDeliverablesMarkdown(deliverablesChecklist) {
  if (!deliverablesChecklist || deliverablesChecklist.length === 0) {
    return '# Deliverables Checklist\n\n- [ ] To be confirmed.';
  }
  const lines = deliverablesChecklist.flatMap((item) => {
    const header = `- [${item.completed ? 'x' : ' '}] ${item.title || item.description} (${item.status || 'To be confirmed'})${
      item.description && item.title && item.description !== item.title ? `: ${item.description}` : ''
    }`;
    const nested = (item.includedFunctionalFeatures || []).map(
      (feat) => `  - Confirmed capability: ${feat}`
    );
    return [header, ...nested];
  });
  return ['# Deliverables Checklist', '', ...lines].join('\n');
}

export function formatClarificationQuestionsMarkdown(questions) {
  if (!questions || questions.length === 0) {
    return '# Clarification Questions\n\nNo open clarification questions.';
  }
  const lines = questions.map(
    (q, idx) =>
      `${idx + 1}. [${q.priority || 'MEDIUM'}] ${q.question || 'To be confirmed.'}\n   - Related: ${
        q.relatedRequirement || 'General scope'
      }\n   - Why it matters: ${q.whyItMatters || ''}\n   - Impact if unanswered: ${q.impactIfUnanswered || ''}`
  );
  return ['# Prioritised Clarification Questions', '', ...lines].join('\n');
}

export function formatFullAnalysisMarkdown(rawAnalysis) {
  const analysis = rawAnalysis && typeof rawAnalysis === 'object' ? rawAnalysis : {};
  const vagueLines = (analysis.vagueExpressions || []).map(
    (v) => `- "${v.phrase || ''}": ${v.whyUnclear || ''} (Direction: ${v.clarificationDirection || 'To be confirmed.'})`
  );

  const missingLines = (analysis.missingInformationChecklist || []).map(
    (m) => `- ${m.topic || 'Unspecified'} [${m.decisionCategory || 'CONDITIONAL'} | ${m.status || 'To be confirmed.'}]: ${m.whyItMatters || m.explanation || ''}`
  );

  return [
    '# BriefReady Analysis Report',
    '',
    `Project Type: ${analysis.resolvedProjectType || 'Unspecified'} (Confidence: ${analysis.projectTypeConfidence || 'UNKNOWN'})`,
    '',
    '## Original Request',
    analysis.originalRequest || 'No original request provided.',
    '',
    '## Executive Summary',
    analysis.executiveSummary || 'To be confirmed.',
    '',
    formatRequirementsMarkdown(analysis.requirements),
    '',
    '## Vague & Ambiguous Expressions',
    ...(vagueLines.length > 0 ? vagueLines : ['- None identified.']),
    '',
    '## Missing Information Checklist',
    ...(missingLines.length > 0 ? missingLines : ['- None identified.']),
    '',
    formatClarificationQuestionsMarkdown(analysis.clarificationQuestions),
    '',
    formatProjectBriefMarkdown(analysis.brief),
    '',
    formatDeliverablesMarkdown(analysis.deliverablesChecklist),
  ].join('\n');
}

export function formatUtcTimestamp(isoValue) {
  if (!isoValue) return 'Just now';
  try {
    const d = new Date(isoValue);
    if (Number.isNaN(d.getTime())) return String(isoValue);
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(isoValue);
  }
}
