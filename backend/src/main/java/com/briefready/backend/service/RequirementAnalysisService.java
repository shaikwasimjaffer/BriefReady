package com.briefready.backend.service;

import com.briefready.backend.domain.DeliverableItem;
import com.briefready.backend.domain.EditableBrief;
import com.briefready.backend.domain.ExtractedRequirement;
import com.briefready.backend.domain.MissingChecklistItem;
import com.briefready.backend.domain.PrioritisedQuestion;
import com.briefready.backend.domain.ProjectRequest;
import com.briefready.backend.domain.ProjectType;
import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.domain.VagueExpressionItem;
import com.briefready.backend.domain.VerificationStatus;
import com.briefready.backend.domain.VerifiedRequirement;
import com.briefready.backend.dto.AiExtractionResult;
import com.briefready.backend.dto.AnalysisRequest;
import com.briefready.backend.dto.AnalysisResponse;
import com.briefready.backend.dto.RequirementCounts;
import com.briefready.backend.dto.RequirementVerificationResponse;
import com.briefready.backend.service.AiRequirementExtractor.RepairCandidate;
import com.briefready.backend.service.AiRequirementExtractor.RepairedQuotation;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;

/**
 * End-to-end BriefReady requirement analysis orchestrator:
 * AI extraction -> bounded validation -> deterministic Source Integrity Gate ->
 * project-type checklist -> impact-based question prioritisation -> editable brief assembly.
 */
@Service
public class RequirementAnalysisService {

    private static final int MAX_EXTRACTED_ITEMS = 50;
    private static final Pattern WEBSITE_SIGNAL_PATTERN = Pattern.compile(
        "\\b(?:websites?|web\\s*sites?|web\\s*apps?|web\\s*applications?|mobile\\s+websites?|mobile\\s+web\\s*sites?|mobile\\s+sites?|mobile[-\\s]friendly\\s+websites?|responsive\\s+(?:mobile\\s+)?websites?|e-?commerce\\s+(?:web)?sites?|landing\\s+pages?)\\b",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern NATIVE_MOBILE_SIGNAL_PATTERN = Pattern.compile(
        "\\b(?:android|ios|iphone|ipad|mobile\\s+apps?|mobile\\s+applications?|native\\s+apps?|cross[-\\s]platform\\s+apps?|flutter|react\\s+native|play\\s+store|app\\s+store|apk|ipa|ordering\\s+apps?)\\b",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern API_SIGNAL_PATTERN = Pattern.compile(
        "\\b(?:rest\\s+api|graphql\\s+api|backend\\s+(?:service|api)|api\\s+service|microservices?)\\b",
        Pattern.CASE_INSENSITIVE
    );
    private static final String HUMAN_REVIEW_NOTICE =
        "Human review required: Lexical evidence verification confirms exact quotation presence, "
            + "not semantic interpretation. Review and edit all findings before sharing with a client.";

    private final AiRequirementExtractor aiExtractor;
    private final SourceIntegrityGateService sourceIntegrityGateService;
    private final MissingInformationChecklistService checklistService;
    private final QuestionPrioritisationService questionPrioritisationService;
    private final BriefAssemblyService briefAssemblyService;

    public RequirementAnalysisService(
        AiRequirementExtractor aiExtractor,
        SourceIntegrityGateService sourceIntegrityGateService,
        MissingInformationChecklistService checklistService,
        QuestionPrioritisationService questionPrioritisationService,
        BriefAssemblyService briefAssemblyService
    ) {
        this.aiExtractor = aiExtractor;
        this.sourceIntegrityGateService = sourceIntegrityGateService;
        this.checklistService = checklistService;
        this.questionPrioritisationService = questionPrioritisationService;
        this.briefAssemblyService = briefAssemblyService;
    }

    public AnalysisResponse analyze(AnalysisRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("Analysis request must not be null.");
        }
        // Preserve exact rawText without trimming, rewriting, or normalising.
        String rawText = request.rawText();
        ProjectRequest projectRequest = new ProjectRequest(rawText);
        ProjectType requestedType = request.projectType() != null ? request.projectType() : ProjectType.AUTO_DETECT;

        AiExtractionResult aiResult = aiExtractor.extract(rawText, requestedType);

        List<ExtractedRequirement> boundedRequirements = boundRequirements(aiResult.requirements());
        RequirementVerificationResponse verification =
            sourceIntegrityGateService.verifyAll(projectRequest, boundedRequirements);
        verification = repairAndReverifyIfNeeded(projectRequest, boundedRequirements, verification);
        List<VerifiedRequirement> verifiedRequirements = verification.verifiedRequirements();

        ProjectType aiDetectedEnum = resolveProjectType(requestedType, aiResult.detectedProjectType());
        ProjectType resolvedEnum = resolveProjectTypeWithFallback(
            requestedType,
            aiResult.detectedProjectType(),
            rawText
        );
        boolean overriddenMobileSite = requestedType == ProjectType.AUTO_DETECT
            && aiDetectedEnum == ProjectType.MOBILE_APP
            && resolvedEnum == ProjectType.WEBSITE_WEB_APP;
        String resolvedLabel = resolvedEnum != null ? resolvedEnum.displayName() : "Uncertain";
        String confidence = resolveConfidence(requestedType, aiResult.projectTypeConfidence(), overriddenMobileSite);
        String rationale = resolveRationale(requestedType, resolvedLabel, aiResult.projectTypeRationale(), overriddenMobileSite);

        List<MissingChecklistItem> missingChecklist =
            checklistService.evaluate(rawText, resolvedEnum, verifiedRequirements);
        verifiedRequirements = filterAndDeduplicateMissingRequirements(
            resolvedEnum,
            verifiedRequirements,
            missingChecklist
        );
        verifiedRequirements = enrichSemanticCategories(verifiedRequirements);

        List<PrioritisedQuestion> questions = questionPrioritisationService.prioritise(
            verifiedRequirements,
            missingChecklist,
            aiResult.candidateQuestions()
        );

        String summary = resolveExecutiveSummary(
            aiResult.executiveSummary(),
            verifiedRequirements,
            missingChecklist
        );

        EditableBrief brief = briefAssemblyService.assembleBrief(
            rawText,
            summary,
            aiResult.draftBrief(),
            verifiedRequirements,
            missingChecklist,
            questions
        );
        List<DeliverableItem> deliverablesChecklist =
            briefAssemblyService.buildDeliverablesChecklistFromRequirements(
                aiResult.draftBrief(),
                verifiedRequirements,
                questions
            );

        List<VagueExpressionItem> vagueExpressions = boundVagueExpressions(aiResult.vagueExpressions());
        RequirementCounts counts = computeCounts(verifiedRequirements);

        return new AnalysisResponse(
            rawText,
            requestedType,
            resolvedLabel,
            confidence,
            rationale,
            summary,
            verifiedRequirements,
            counts,
            vagueExpressions,
            missingChecklist,
            questions,
            brief,
            deliverablesChecklist,
            HUMAN_REVIEW_NOTICE
        );
    }

    private List<ExtractedRequirement> boundRequirements(List<ExtractedRequirement> items) {
        if (items == null) {
            return List.of();
        }
        return items.stream()
            .filter(item -> item != null && item.requirement() != null && !item.requirement().isBlank()
                && item.classification() != null)
            .limit(MAX_EXTRACTED_ITEMS)
            .toList();
    }

    private List<VagueExpressionItem> boundVagueExpressions(List<VagueExpressionItem> items) {
        if (items == null) {
            return List.of();
        }
        return items.stream()
            .filter(item -> item != null && item.phrase() != null && !item.phrase().isBlank())
            .limit(MAX_EXTRACTED_ITEMS)
            .toList();
    }

    private RequirementVerificationResponse repairAndReverifyIfNeeded(
        ProjectRequest projectRequest,
        List<ExtractedRequirement> boundedRequirements,
        RequirementVerificationResponse initialVerification
    ) {
        List<VerifiedRequirement> current = initialVerification.verifiedRequirements();
        List<RepairCandidate> failedCandidates = new ArrayList<>();
        for (int i = 0; i < boundedRequirements.size() && i < current.size(); i++) {
            VerifiedRequirement vr = current.get(i);
            if ((vr.classification() == RequirementClassification.CONFIRMED
                || vr.classification() == RequirementClassification.UNCLEAR)
                && vr.sourceEvidence().verificationStatus() == VerificationStatus.UNVERIFIED) {
                failedCandidates.add(new RepairCandidate(
                    i,
                    vr.requirement(),
                    vr.classification(),
                    vr.sourceEvidence().sourceQuote(),
                    vr.sourceEvidence().verificationWarning()
                ));
            }
        }
        if (failedCandidates.isEmpty()) {
            return initialVerification;
        }

        List<RepairedQuotation> repairs = aiExtractor.repairQuotations(projectRequest.rawText(), failedCandidates);
        if (repairs == null || repairs.isEmpty()) {
            return initialVerification;
        }

        Map<Integer, RepairedQuotation> repairByIndex = new HashMap<>();
        for (RepairedQuotation r : repairs) {
            if (r != null && r.sourceQuote() != null && !r.sourceQuote().isBlank()) {
                repairByIndex.putIfAbsent(r.index(), r);
            }
        }
        if (repairByIndex.isEmpty()) {
            return initialVerification;
        }

        List<ExtractedRequirement> updatedCandidates = new ArrayList<>(boundedRequirements);
        boolean anyUpdated = false;
        for (RepairCandidate failed : failedCandidates) {
            RepairedQuotation repair = repairByIndex.get(failed.index());
            if (repair != null) {
                ExtractedRequirement orig = updatedCandidates.get(failed.index());
                updatedCandidates.set(failed.index(), new ExtractedRequirement(
                    orig.requirement(),
                    orig.classification(),
                    repair.sourceQuote(),
                    null,
                    null,
                    orig.reason(),
                    repair.sourceContext(),
                    orig.semanticCategory()
                ));
                anyUpdated = true;
            }
        }
        if (!anyUpdated) {
            return initialVerification;
        }
        return sourceIntegrityGateService.verifyAll(projectRequest, updatedCandidates);
    }

    private List<VerifiedRequirement> filterAndDeduplicateMissingRequirements(
        ProjectType resolvedType,
        List<VerifiedRequirement> verifiedRequirements,
        List<MissingChecklistItem> missingChecklist
    ) {
        Set<CanonicalDecisionTopic> coveredTopics = EnumSet.noneOf(CanonicalDecisionTopic.class);
        if (missingChecklist != null) {
            for (MissingChecklistItem item : missingChecklist) {
                CanonicalDecisionTopic topic = CanonicalDecisionTopic.classify(item.topic());
                if (topic != CanonicalDecisionTopic.OTHER) {
                    coveredTopics.add(topic);
                }
            }
        }
        List<VerifiedRequirement> deduplicated = new ArrayList<>();
        for (VerifiedRequirement req : verifiedRequirements) {
            if (req.classification() == RequirementClassification.MISSING) {
                if (!checklistService.isMissingDecisionRelevant(resolvedType, req.requirement(), verifiedRequirements)) {
                    continue;
                }
                CanonicalDecisionTopic topic = CanonicalDecisionTopic.classify(req.requirement());
                if (topic != CanonicalDecisionTopic.OTHER && !coveredTopics.add(topic)) {
                    continue;
                }
            }
            deduplicated.add(req);
        }
        return deduplicated;
    }

    private List<VerifiedRequirement> enrichSemanticCategories(List<VerifiedRequirement> requirements) {
        return requirements.stream()
            .map(req -> new VerifiedRequirement(
                req.requirement(),
                req.classification(),
                req.sourceEvidence(),
                req.reason(),
                briefAssemblyService.classifySemanticCategory(req)
            ))
            .toList();
    }

    private String resolveExecutiveSummary(
        String aiSummary,
        List<VerifiedRequirement> verifiedRequirements,
        List<MissingChecklistItem> missingChecklist
    ) {
        if (aiSummary != null && !aiSummary.isBlank()) {
            return aiSummary.trim();
        }
        long confirmedCount = verifiedRequirements.stream()
            .filter(r -> r.classification() == RequirementClassification.CONFIRMED)
            .count();
        long unclearCount = verifiedRequirements.stream()
            .filter(r -> r.classification() == RequirementClassification.UNCLEAR)
            .count();
        if (confirmedCount == 0 && unclearCount == 0 && missingChecklist.isEmpty()) {
            return "To be confirmed.";
        }
        return String.format(
            "Analysis identified %d confirmed requirement(s), %d unclear expectation(s) requiring clarification, and %d missing project decision(s).",
            confirmedCount,
            unclearCount,
            missingChecklist.size()
        );
    }

    private ProjectType resolveProjectType(ProjectType requestedType, String detected) {
        if (requestedType != ProjectType.AUTO_DETECT) {
            return requestedType;
        }
        if (detected == null || detected.isBlank()) {
            return null;
        }
        String upper = detected.trim().toUpperCase(Locale.ROOT);
        return switch (upper) {
            case "WEBSITE_WEB_APP", "WEBSITE", "WEB_APPLICATION" -> ProjectType.WEBSITE_WEB_APP;
            case "MOBILE_APP", "MOBILE" -> ProjectType.MOBILE_APP;
            case "API_BACKEND_SERVICE", "API", "BACKEND" -> ProjectType.API_BACKEND_SERVICE;
            default -> null;
        };
    }

    private ProjectType resolveProjectTypeWithFallback(
        ProjectType requestedType,
        String detected,
        String rawText
    ) {
        ProjectType resolved = resolveProjectType(requestedType, detected);
        if (requestedType != ProjectType.AUTO_DETECT || rawText == null) {
            return resolved;
        }
        boolean hasWebSignal = WEBSITE_SIGNAL_PATTERN.matcher(rawText).find();
        boolean hasNativeMobileSignal = NATIVE_MOBILE_SIGNAL_PATTERN.matcher(rawText).find();
        boolean hasApiSignal = API_SIGNAL_PATTERN.matcher(rawText).find();

        // Semantic guard: "mobile website" / "mobile-friendly website" without native app signals is WEBSITE_WEB_APP, never MOBILE_APP.
        if (hasWebSignal && !hasNativeMobileSignal && (resolved == null || resolved == ProjectType.MOBILE_APP)) {
            return ProjectType.WEBSITE_WEB_APP;
        }
        if (resolved != null) {
            return resolved;
        }
        if (hasApiSignal && !hasWebSignal && !hasNativeMobileSignal) {
            return ProjectType.API_BACKEND_SERVICE;
        }
        if (hasNativeMobileSignal && !hasWebSignal) {
            return ProjectType.MOBILE_APP;
        }
        if (hasWebSignal && !hasNativeMobileSignal) {
            return ProjectType.WEBSITE_WEB_APP;
        }
        return null;
    }

    private String resolveConfidence(ProjectType requestedType, String aiConfidence, boolean overriddenMobileSite) {
        if (requestedType != ProjectType.AUTO_DETECT) {
            return "EXPLICIT";
        }
        if (overriddenMobileSite) {
            return "HIGH";
        }
        if (aiConfidence == null || aiConfidence.isBlank()) {
            return "LOW";
        }
        return aiConfidence.trim().toUpperCase(Locale.ROOT);
    }

    private String resolveRationale(
        ProjectType requestedType,
        String resolvedLabel,
        String aiRationale,
        boolean overriddenMobileSite
    ) {
        if (requestedType != ProjectType.AUTO_DETECT) {
            return "Explicitly selected by the user as " + requestedType.displayName() + ".";
        }
        if (overriddenMobileSite) {
            return "Resolved as Website / Web Application because the request specifies a website optimised for mobile screens rather than a native Android/iOS mobile application.";
        }
        if (aiRationale != null && !aiRationale.isBlank()) {
            return aiRationale.trim();
        }
        if ("Uncertain".equals(resolvedLabel)) {
            return "The client request does not contain enough technical signals to confirm a specific project category.";
        }
        return "Inferred from wording in the client request.";
    }

    private RequirementCounts computeCounts(List<VerifiedRequirement> requirements) {
        long confirmed = requirements.stream()
            .filter(r -> r.classification() == RequirementClassification.CONFIRMED)
            .count();
        long unclear = requirements.stream()
            .filter(r -> r.classification() == RequirementClassification.UNCLEAR)
            .count();
        long missing = requirements.stream()
            .filter(r -> r.classification() == RequirementClassification.MISSING)
            .count();
        long verified = requirements.stream()
            .filter(r -> r.sourceEvidence().verificationStatus() == VerificationStatus.VERIFIED
                || r.sourceEvidence().verificationStatus() == VerificationStatus.POSITION_CORRECTED)
            .count();
        long positionCorrected = requirements.stream()
            .filter(r -> r.sourceEvidence().verificationStatus() == VerificationStatus.POSITION_CORRECTED)
            .count();
        long unverified = requirements.stream()
            .filter(r -> r.sourceEvidence().verificationStatus() == VerificationStatus.UNVERIFIED)
            .count();
        return new RequirementCounts(confirmed, unclear, missing, verified, positionCorrected, unverified);
    }
}
