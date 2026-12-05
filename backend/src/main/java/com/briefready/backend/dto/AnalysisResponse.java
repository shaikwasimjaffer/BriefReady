package com.briefready.backend.dto;

import com.briefready.backend.domain.DeliverableItem;
import com.briefready.backend.domain.EditableBrief;
import com.briefready.backend.domain.MissingChecklistItem;
import com.briefready.backend.domain.PrioritisedQuestion;
import com.briefready.backend.domain.ProjectType;
import com.briefready.backend.domain.VagueExpressionItem;
import com.briefready.backend.domain.VerifiedRequirement;
import java.util.List;

/**
 * Complete, evidence-grounded analysis response returned to the BriefReady frontend.
 */
public record AnalysisResponse(
    String originalRequest,
    ProjectType requestedProjectType,
    String resolvedProjectType,
    String projectTypeConfidence,
    String projectTypeRationale,
    String executiveSummary,
    List<VerifiedRequirement> requirements,
    RequirementCounts counts,
    List<VagueExpressionItem> vagueExpressions,
    List<MissingChecklistItem> missingInformationChecklist,
    List<PrioritisedQuestion> clarificationQuestions,
    EditableBrief brief,
    List<DeliverableItem> deliverablesChecklist,
    String humanReviewNotice
) {
}
