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
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;

/**
 * End-to-end BriefReady requirement analysis orchestrator:
 * AI extraction -> bounded validation -> deterministic Source Integrity Gate ->
 * project-type checklist -> impact-based question prioritisation -> editable brief assembly.
 */
@Service
public class RequirementAnalysisService {

    private static final int MAX_EXTRACTED_ITEMS = 50;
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
        List<VerifiedRequirement> verifiedRequirements = verification.verifiedRequirements();

        ProjectType resolvedEnum = resolveProjectType(requestedType, aiResult.detectedProjectType());
        String resolvedLabel = resolvedEnum != null ? resolvedEnum.displayName() : "Uncertain";
        String confidence = resolveConfidence(requestedType, aiResult.projectTypeConfidence());
        String rationale = resolveRationale(requestedType, resolvedLabel, aiResult.projectTypeRationale());

        List<MissingChecklistItem> missingChecklist =
            checklistService.evaluate(rawText, resolvedEnum, verifiedRequirements);

        List<PrioritisedQuestion> questions = questionPrioritisationService.prioritise(
            verifiedRequirements,
            missingChecklist,
            aiResult.candidateQuestions()
        );

        String summary = (aiResult.executiveSummary() == null || aiResult.executiveSummary().isBlank())
            ? "To be confirmed."
            : aiResult.executiveSummary().trim();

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

    private String resolveConfidence(ProjectType requestedType, String aiConfidence) {
        if (requestedType != ProjectType.AUTO_DETECT) {
            return "EXPLICIT";
        }
        if (aiConfidence == null || aiConfidence.isBlank()) {
            return "LOW";
        }
        return aiConfidence.trim().toUpperCase(Locale.ROOT);
    }

    private String resolveRationale(ProjectType requestedType, String resolvedLabel, String aiRationale) {
        if (requestedType != ProjectType.AUTO_DETECT) {
            return "Explicitly selected by the user as " + requestedType.displayName() + ".";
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
