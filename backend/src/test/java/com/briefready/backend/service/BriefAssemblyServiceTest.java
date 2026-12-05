package com.briefready.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.briefready.backend.domain.EditableBrief;
import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.domain.SourceEvidence;
import com.briefready.backend.domain.VerificationStatus;
import com.briefready.backend.domain.VerifiedRequirement;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class BriefAssemblyServiceTest {

    private BriefAssemblyService service;

    @BeforeEach
    void setUp() {
        service = new BriefAssemblyService();
    }

    @Test
    void marksUnresolvedFieldsToBeConfirmedAndExcludesUnverifiedFromConfirmedRequirements() {
        VerifiedRequirement verifiedConfirmed = new VerifiedRequirement(
            "Appointment booking form",
            RequirementClassification.CONFIRMED,
            new SourceEvidence("book appointments online", 0, 24, VerificationStatus.VERIFIED, null),
            "Explicitly stated"
        );
        VerifiedRequirement unverifiedClaim = new VerifiedRequirement(
            "Stripe billing",
            RequirementClassification.CONFIRMED,
            new SourceEvidence("Stripe billing", null, null, VerificationStatus.UNVERIFIED, "Not found"),
            "Hallucinated"
        );

        EditableBrief brief = service.assembleBrief(
            "Dental clinic website",
            null,
            List.of(verifiedConfirmed, unverifiedClaim),
            List.of(),
            List.of()
        );

        assertEquals(List.of("Appointment booking form"), brief.confirmedRequirements());
        assertFalse(brief.confirmedRequirements().contains("Stripe billing"));
        assertEquals(BriefAssemblyService.TO_BE_CONFIRMED, brief.timelineAndMilestones());
        assertEquals(BriefAssemblyService.TO_BE_CONFIRMED, brief.acceptanceCriteria());
        assertEquals(BriefAssemblyService.TO_BE_CONFIRMED, brief.targetUsers());
        assertTrue(brief.openDecisions().stream().anyMatch(d -> d.contains("Stripe billing")));
    }
}
