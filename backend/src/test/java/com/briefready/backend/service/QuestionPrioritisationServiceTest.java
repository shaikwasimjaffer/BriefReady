package com.briefready.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.briefready.backend.domain.ImpactDimension;
import com.briefready.backend.domain.MissingChecklistItem;
import com.briefready.backend.domain.PrioritisedQuestion;
import com.briefready.backend.domain.QuestionPriority;
import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.domain.SourceEvidence;
import com.briefready.backend.domain.VerificationStatus;
import com.briefready.backend.domain.VerifiedRequirement;
import com.briefready.backend.dto.AiExtractionResult.AiCandidateQuestion;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class QuestionPrioritisationServiceTest {

    private QuestionPrioritisationService service;

    @BeforeEach
    void setUp() {
        service = new QuestionPrioritisationService();
    }

    @Test
    void ranksHighPriorityScopeQuestionsBeforeLowerPriorityOnesAndFiltersConfirmed() {
        VerifiedRequirement confirmed = new VerifiedRequirement(
            "User login",
            RequirementClassification.CONFIRMED,
            new SourceEvidence("user login", 0, 10, VerificationStatus.VERIFIED, null),
            "Explicitly stated"
        );
        VerifiedRequirement unclear = new VerifiedRequirement(
            "Modern visual design",
            RequirementClassification.UNCLEAR,
            new SourceEvidence("modern", 15, 21, VerificationStatus.VERIFIED, null),
            "Subjective design term"
        );

        List<MissingChecklistItem> missing = List.of(
            new MissingChecklistItem(
                "web-pages",
                "Required pages and core features",
                "Defines scope and effort.",
                "To be confirmed.",
                List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.DEVELOPMENT_EFFORT)
            )
        );

        List<AiCandidateQuestion> aiCandidates = List.of(
            new AiCandidateQuestion(
                "Do you need user login?",
                "Already confirmed",
                "No additional risk.",
                "User login",
                List.of(ImpactDimension.TECHNICAL_ARCHITECTURE)
            ),
            new AiCandidateQuestion(
                "What acceptance criteria define completion?",
                "Needed for sign-off",
                "Could cause delivery disputes.",
                "Acceptance criteria",
                List.of(ImpactDimension.ACCEPTANCE_CRITERIA)
            )
        );

        List<PrioritisedQuestion> questions = service.prioritise(List.of(confirmed, unclear), missing, aiCandidates);

        assertFalse(questions.stream().anyMatch(q -> q.relatedRequirement().equals("User login")));
        assertEquals(QuestionPriority.HIGH, questions.get(0).priority());
        assertTrue(questions.stream().anyMatch(q -> q.priority() == QuestionPriority.MEDIUM));
    }
}
