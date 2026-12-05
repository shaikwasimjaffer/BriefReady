const PLATFORM_TERMS = [
  'android',
  'ios',
  'mobile platform',
  'mobile app',
  'mobile application',
  'web platform',
  'web app',
  'web application',
  'website',
  'e-commerce website',
  'ecommerce website',
  'rest api',
  'graphql api',
  'cross-platform',
  'platform',
];

const FUNCTIONAL_ACTION_TERMS = [
  'track',
  'monitor',
  'record',
  'log ',
  'view',
  'browse',
  'search',
  'filter',
  'purchase',
  'buy',
  'checkout',
  'pay',
  'cart',
  'order',
  'manage',
  'edit',
  'delete',
  'update',
  'upload',
  'download',
  'send',
  'receive',
  'notify',
  'notification',
  'reminder',
  'alert',
  'report',
  'sync',
  'authenticate',
  'login',
  'register',
  'borrow',
  'return',
  'book',
  'schedule',
  'dashboard',
  'email',
  'export',
  'users can',
  'users should',
  'customers can',
  'customers should',
  'administrators should',
  'allow users',
  'allow customers',
];

export function isPlatformConstraintText(text) {
  if (!text || !text.trim()) return false;
  const lower = text.trim().toLowerCase();
  const mentionsPlatform = PLATFORM_TERMS.some((term) => lower.includes(term));
  if (!mentionsPlatform) return false;
  return !FUNCTIONAL_ACTION_TERMS.some((term) => lower.includes(term));
}

export function isServerEvidenceTrusted(status) {
  return status === 'VERIFIED' || status === 'POSITION_CORRECTED';
}

function deriveDeliverableTitle(requirement) {
  const trimmed = (requirement || '').trim();
  const lower = trimmed.toLowerCase();
  if (isPlatformConstraintText(trimmed)) {
    if (lower.includes('android') && !lower.includes('ios')) return 'Android Application Foundation';
    if (lower.includes('ios') && !lower.includes('android')) return 'iOS Application Foundation';
  }
  const cleaned = trimmed
    .replace(/\.$/, '')
    .replace(/^(users? should be able to|customers? should be able to|admins? should be able to|the application should|build an?|create a|provide a)\s+/i, '');
  if (!cleaned) return trimmed;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/**
 * Normalizes a fresh backend response, preserving original server classification/text/evidence
 * immutably and linking derived deliverables back to their source requirement IDs.
 */
export function normalizeAnalysisState(serverPayload) {
  const originalSnapshot = structuredClone(serverPayload);

  const normalizedRequirements = (serverPayload.requirements || []).map((req, index) => ({
    ...req,
    id: req.id || `req-${index + 1}`,
    originalRequirement: req.requirement,
    originalClassification: req.classification,
    userEditedText: false,
    userReclassified: false,
    editReviewed: false,
  }));

  const normalizedQuestions = (serverPayload.clarificationQuestions || []).map((q, index) => ({
    ...q,
    id: q.id || `q-${index + 1}`,
    userEdited: false,
  }));

  const normalizedDeliverables = (serverPayload.deliverablesChecklist || []).map((del, index) => {
    const matchedReq = normalizedRequirements.find((r) => {
      const desc = (del.description || '').toLowerCase();
      const reqText = (r.requirement || '').toLowerCase();
      const quote = (r.sourceEvidence?.sourceQuote || '').toLowerCase();
      return (
        desc === reqText ||
        desc.startsWith(`${reqText} —`) ||
        (quote && (del.sourceRequirementOrReason || '').toLowerCase().includes(`"${quote}"`))
      );
    });
    return {
      ...del,
      id: del.id || `del-${index + 1}`,
      sourceRequirementId: matchedReq ? matchedReq.id : null,
      userEdited: false,
      userCreated: false,
      needsSyncReview: false,
      sourceRequirementRemoved: false,
    };
  });

  return {
    originalAnalysis: originalSnapshot,
    currentAnalysis: {
      ...serverPayload,
      requirements: normalizedRequirements,
      clarificationQuestions: normalizedQuestions,
      deliverablesChecklist: normalizedDeliverables,
    },
  };
}

export function recalculateCounts(requirements) {
  let confirmed = 0;
  let unclear = 0;
  let missing = 0;
  let verified = 0;
  let positionCorrected = 0;
  let unverified = 0;
  let edited = 0;
  let unreviewedEdits = 0;

  for (const req of requirements || []) {
    if (req.classification === 'CONFIRMED') confirmed++;
    else if (req.classification === 'UNCLEAR') unclear++;
    else if (req.classification === 'MISSING') missing++;

    const status = req.sourceEvidence?.verificationStatus;
    if (status === 'VERIFIED') verified++;
    else if (status === 'POSITION_CORRECTED') {
      verified++;
      positionCorrected++;
    } else if (status === 'UNVERIFIED') {
      unverified++;
    }

    const isEdited = Boolean(req.userEditedText || req.userReclassified || req.userEdited);
    if (isEdited) {
      edited++;
      if (!req.editReviewed) {
        unreviewedEdits++;
      }
    }
  }

  return { confirmed, unclear, missing, verified, positionCorrected, unverified, edited, unreviewedEdits };
}

export function computeDerivedBriefFields({
  requirements,
  missingChecklist,
  clarificationQuestions,
  deliverablesChecklist,
  originalBrief,
}) {
  const reqs = requirements || [];
  const checklist = missingChecklist || [];
  const questions = clarificationQuestions || [];
  const deliverables = deliverablesChecklist || [];

  const confirmedReqs = reqs.filter((r) => r.classification === 'CONFIRMED');
  const trustedConfirmed = confirmedReqs.filter((r) => isServerEvidenceTrusted(r.sourceEvidence?.verificationStatus));

  const confirmedRequirements = confirmedReqs
    .map((r) => {
      if (r.userReclassified || r.userEditedText) {
        const tag = r.editReviewed ? 'Reviewed edit' : 'Edited — verification pending';
        return `${r.requirement} (${tag})`;
      }
      if (!isServerEvidenceTrusted(r.sourceEvidence?.verificationStatus)) {
        return null;
      }
      return r.requirement;
    })
    .filter(Boolean);

  const unclearRequirements = reqs
    .filter((r) => r.classification === 'UNCLEAR' || r.sourceEvidence?.verificationStatus === 'UNVERIFIED')
    .map((r) => `${r.requirement} (${r.reason || 'To be confirmed.'})`);

  const missingInfoList = reqs
    .filter((r) => r.classification === 'MISSING')
    .map((r) => r.requirement);
  for (const item of checklist) {
    if (item?.topic && !missingInfoList.includes(item.topic)) {
      missingInfoList.push(item.topic);
    }
  }

  const functionalRequirements = confirmedReqs
    .filter((r) => {
      const trustedOrEdited = isServerEvidenceTrusted(r.sourceEvidence?.verificationStatus) || r.userReclassified || r.userEditedText;
      return trustedOrEdited && !isPlatformConstraintText(r.requirement);
    })
    .map((r) => r.requirement);

  const technicalConstraints = [];
  for (const r of confirmedReqs) {
    const trustedOrEdited = isServerEvidenceTrusted(r.sourceEvidence?.verificationStatus) || r.userReclassified || r.userEditedText;
    if (trustedOrEdited && isPlatformConstraintText(r.requirement)) {
      const suffix = r.userReclassified || r.userEditedText ? '(Reviewer updated)' : '(Confirmed in request)';
      technicalConstraints.push(`${r.requirement} ${suffix}`);
    }
  }
  for (const orig of originalBrief?.technicalConstraints || []) {
    if (orig && orig !== 'To be confirmed.' && !orig.includes('(Confirmed in request)') && !technicalConstraints.includes(orig)) {
      technicalConstraints.push(orig);
    }
  }

  const openDecisions = [
    ...reqs
      .filter((r) => r.classification !== 'CONFIRMED' || (!isServerEvidenceTrusted(r.sourceEvidence?.verificationStatus) && !r.userReclassified))
      .map((r) => `${r.requirement} — To be confirmed.`),
    ...checklist.map((m) => `${m.topic} — To be confirmed.`),
  ].filter((val, idx, arr) => arr.indexOf(val) === idx);

  const clarificationQuestionSummaries =
    questions.length === 0
      ? ['No open clarification questions.']
      : questions.map((q) => `[${q.priority}] ${q.question}`);

  const deliverableSummaries =
    deliverables.length === 0
      ? ['To be confirmed.']
      : deliverables.map((d) => `${d.title || d.description} (${d.status || 'To be confirmed'})`);

  void trustedConfirmed;

  return {
    confirmedRequirements: confirmedRequirements.length > 0 ? confirmedRequirements : ['To be confirmed.'],
    unclearRequirements: unclearRequirements.length > 0 ? unclearRequirements : ['None identified.'],
    missingInformation: missingInfoList.length > 0 ? missingInfoList : ['None identified.'],
    functionalRequirements: functionalRequirements.length > 0 ? functionalRequirements : ['To be confirmed.'],
    technicalConstraints: technicalConstraints.length > 0 ? technicalConstraints : ['To be confirmed.'],
    openDecisions: openDecisions.length > 0 ? openDecisions : ['None identified.'],
    clarificationQuestions: clarificationQuestionSummaries,
    deliverables: deliverableSummaries,
  };
}

export function syncDeliverablesFromRequirements(deliverablesChecklist, requirements) {
  const reqById = new Map((requirements || []).map((r) => [r.id, r]));
  const updated = [];

  for (const item of deliverablesChecklist || []) {
    if (item.userCreated || !item.sourceRequirementId) {
      updated.push(item);
      continue;
    }

    const req = reqById.get(item.sourceRequirementId);
    if (!req) {
      if (item.userEdited) {
        updated.push({ ...item, sourceRequirementRemoved: true, needsSyncReview: true });
      }
      continue;
    }

    if (req.classification === 'MISSING') {
      if (item.userEdited) {
        updated.push({ ...item, needsSyncReview: true });
      }
      continue;
    }

    const targetStatus = req.classification === 'CONFIRMED' ? 'Confirmed' : 'To be confirmed';
    const baseTitle = deriveDeliverableTitle(req.requirement);
    const targetTitle = req.classification === 'CONFIRMED' ? baseTitle : `${baseTitle} (Clarification Needed)`;
    const targetDesc = req.classification === 'CONFIRMED' ? req.requirement : `${req.requirement} — To be confirmed`;

    if (item.userEdited) {
      const changedUpstream =
        item.status !== targetStatus || item.description !== targetDesc;
      updated.push({
        ...item,
        needsSyncReview: item.needsSyncReview || changedUpstream,
      });
    } else {
      updated.push({
        ...item,
        title: targetTitle,
        description: targetDesc,
        status: targetStatus,
      });
    }
  }

  return updated;
}

export function applySynchronisedBrief(currentBrief, derivedFields, editedBriefFields, previousStaleFields) {
  const nextBrief = { ...currentBrief };
  const nextStale = { ...previousStaleFields };

  for (const [field, derivedValue] of Object.entries(derivedFields)) {
    const currentText = JSON.stringify(currentBrief[field] || []);
    const derivedText = JSON.stringify(derivedValue || []);

    if (editedBriefFields[field]) {
      if (currentText !== derivedText) {
        nextStale[field] = true;
      }
    } else {
      nextBrief[field] = derivedValue;
      delete nextStale[field];
    }
  }

  return { brief: nextBrief, staleBriefFields: nextStale };
}
