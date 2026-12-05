package com.briefready.backend.dto;

import com.briefready.backend.domain.ExtractedRequirement;
import com.briefready.backend.domain.ImpactDimension;
import com.briefready.backend.domain.VagueExpressionItem;
import java.util.List;

/**
 * Structured extraction schema returned by the external language model via Spring AI.
 * All requirements and brief claims are subsequently verified and assembled deterministically in Java.
 */
public record AiExtractionResult(
    String detectedProjectType,
    String projectTypeConfidence,
    String projectTypeRationale,
    String executiveSummary,
    List<ExtractedRequirement> requirements,
    List<VagueExpressionItem> vagueExpressions,
    List<AiCandidateQuestion> candidateQuestions,
    AiDraftBrief draftBrief
) {
    public record AiCandidateQuestion(
        String question,
        String whyItMatters,
        String impactIfUnanswered,
        String relatedRequirement,
        List<ImpactDimension> impactDimensions
    ) {
    }

    public record AiDraftBrief(
        String projectOverview,
        String projectObjective,
        String targetUsers,
        List<String> functionalRequirements,
        List<String> nonFunctionalRequirements,
        List<String> technicalConstraints,
        List<String> deliverables,
        List<String> dependencies,
        List<String> assumptionsRequiringConfirmation,
        String acceptanceCriteria,
        String timelineAndMilestones
    ) {
    }
}
