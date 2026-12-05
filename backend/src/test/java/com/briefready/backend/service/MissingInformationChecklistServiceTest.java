package com.briefready.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.briefready.backend.domain.MissingChecklistItem;
import com.briefready.backend.domain.ProjectType;
import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.domain.SourceEvidence;
import com.briefready.backend.domain.VerificationStatus;
import com.briefready.backend.domain.VerifiedRequirement;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class MissingInformationChecklistServiceTest {

    private MissingInformationChecklistService service;

    @BeforeEach
    void setUp() {
        service = new MissingInformationChecklistService();
    }

    @Test
    void doesNotFlagPaymentIntegrationForSimpleInformationalWebsite() {
        List<MissingChecklistItem> items = service.evaluate(
            "Build a dental clinic website with services and contact info.",
            ProjectType.WEBSITE_WEB_APP,
            List.of()
        );

        assertFalse(items.stream().anyMatch(i -> i.id().equals("web-payments")));
        assertTrue(items.stream().allMatch(i -> MissingInformationChecklistService.UNRESOLVED_STATUS.equals(i.status())));
    }

    @Test
    void flagsPaymentIntegrationWhenCommerceIsMentioned() {
        List<MissingChecklistItem> items = service.evaluate(
            "Build an online store with checkout and payment.",
            ProjectType.WEBSITE_WEB_APP,
            List.of()
        );

        assertTrue(items.stream().anyMatch(i -> i.id().equals("web-payments")));
    }

    @Test
    void appliesMobileSpecificChecklistForMobileApp() {
        List<MissingChecklistItem> items = service.evaluate(
            "We need a fitness mobile app.",
            ProjectType.MOBILE_APP,
            List.of()
        );

        assertTrue(items.stream().anyMatch(i -> i.id().equals("mobile-platforms")));
        assertTrue(items.stream().anyMatch(i -> i.id().equals("mobile-store")));
    }

    @Test
    void omitsTopicsAlreadyConfirmedInVerifiedRequirements() {
        VerifiedRequirement confirmedPages = new VerifiedRequirement(
            "Home, Services, and Contact pages",
            RequirementClassification.CONFIRMED,
            new SourceEvidence("Home, Services, and Contact pages", 0, 33, VerificationStatus.VERIFIED, null),
            "Explicitly stated"
        );

        List<MissingChecklistItem> items = service.evaluate(
            "Home, Services, and Contact pages.",
            ProjectType.WEBSITE_WEB_APP,
            List.of(confirmedPages)
        );

        assertFalse(items.stream().anyMatch(i -> i.id().equals("web-pages")));
        assertEquals(MissingInformationChecklistService.UNRESOLVED_STATUS, items.get(0).status());
    }
}
