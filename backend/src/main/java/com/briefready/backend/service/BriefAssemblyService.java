package com.briefready.backend.service;

import com.briefready.backend.domain.DeliverableItem;
import com.briefready.backend.domain.EditableBrief;
import com.briefready.backend.domain.MissingChecklistItem;
import com.briefready.backend.domain.PrioritisedQuestion;
import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.domain.VerificationStatus;
import com.briefready.backend.domain.VerifiedRequirement;
import com.briefready.backend.dto.AiExtractionResult.AiDraftBrief;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;

/**
 * Assembles the 15-section EditableBrief and actionable DeliverablesChecklist strictly
 * from verified requirements, explicit uncertainty, and missing-information gaps.
 */
@Service
public class BriefAssemblyService {

    public static final String TO_BE_CONFIRMED = "To be confirmed.";
    public static final String STATUS_CONFIRMED = "Confirmed";
    public static final String STATUS_TO_BE_CONFIRMED = "To be confirmed";

    public EditableBrief assembleBrief(
        String executiveSummary,
        AiDraftBrief aiDraft,
        List<VerifiedRequirement> requirements,
        List<MissingChecklistItem> missingChecklist,
        List<PrioritisedQuestion> questions
    ) {
        List<String> confirmedRequirements = requirements.stream()
            .filter(r -> r.classification() == RequirementClassification.CONFIRMED
                && r.sourceEvidence().verificationStatus() == VerificationStatus.VERIFIED)
            .map(VerifiedRequirement::requirement)
            .toList();

        List<String> unclearRequirements = requirements.stream()
            .filter(r -> r.classification() == RequirementClassification.UNCLEAR
                || r.sourceEvidence().verificationStatus() == VerificationStatus.UNVERIFIED)
            .map(r -> r.requirement() + " (" + nonBlankOrDefault(r.reason(), TO_BE_CONFIRMED) + ")")
            .toList();

        List<String> missingInformation = new ArrayList<>();
        requirements.stream()
            .filter(r -> r.classification() == RequirementClassification.MISSING)
            .map(VerifiedRequirement::requirement)
            .forEach(missingInformation::add);
        missingChecklist.stream()
            .map(MissingChecklistItem::topic)
            .filter(topic -> !missingInformation.contains(topic))
            .forEach(missingInformation::add);

        List<String> openDecisions = new ArrayList<>();
        requirements.stream()
            .filter(r -> r.classification() != RequirementClassification.CONFIRMED
                || r.sourceEvidence().verificationStatus() == VerificationStatus.UNVERIFIED)
            .map(r -> r.requirement() + " — " + TO_BE_CONFIRMED)
            .forEach(openDecisions::add);
        missingChecklist.stream()
            .map(m -> m.topic() + " — " + TO_BE_CONFIRMED)
            .filter(item -> !openDecisions.contains(item))
            .forEach(openDecisions::add);

        String overview = nonBlankOrDefault(
            aiDraft != null ? aiDraft.projectOverview() : null,
            nonBlankOrDefault(executiveSummary, TO_BE_CONFIRMED)
        );
        String objective = nonBlankOrDefault(
            aiDraft != null ? aiDraft.projectObjective() : null,
            nonBlankOrDefault(executiveSummary, TO_BE_CONFIRMED)
        );
        String targetUsers = nonBlankOrDefault(
            aiDraft != null ? aiDraft.targetUsers() : null,
            TO_BE_CONFIRMED
        );

        List<String> functional = nonEmptyListOrDefault(aiDraft != null ? aiDraft.functionalRequirements() : null);
        List<String> nonFunctional = nonEmptyListOrDefault(aiDraft != null ? aiDraft.nonFunctionalRequirements() : null);
        List<String> technical = nonEmptyListOrDefault(aiDraft != null ? aiDraft.technicalConstraints() : null);
        List<String> deliverables = buildDeliverableDescriptions(aiDraft, confirmedRequirements);
        List<String> dependencies = nonEmptyListOrDefault(aiDraft != null ? aiDraft.dependencies() : null);
        List<String> assumptions = nonEmptyListOrDefault(
            aiDraft != null ? aiDraft.assumptionsRequiringConfirmation() : null
        );
        List<String> questionSummaries = questions == null || questions.isEmpty()
            ? List.of("No open clarification questions.")
            : questions.stream().map(q -> "[" + q.priority() + "] " + q.question()).toList();

        return new EditableBrief(
            overview,
            objective,
            targetUsers,
            confirmedRequirements.isEmpty() ? List.of(TO_BE_CONFIRMED) : confirmedRequirements,
            unclearRequirements.isEmpty() ? List.of("None identified.") : unclearRequirements,
            missingInformation.isEmpty() ? List.of("None identified.") : missingInformation,
            functional,
            nonFunctional,
            technical,
            deliverables.isEmpty() ? List.of(TO_BE_CONFIRMED) : deliverables,
            dependencies,
            questionSummaries,
            assumptions,
            nonBlankOrDefault(aiDraft != null ? aiDraft.acceptanceCriteria() : null, TO_BE_CONFIRMED),
            openDecisions.isEmpty() ? List.of("None identified.") : openDecisions,
            nonBlankOrDefault(aiDraft != null ? aiDraft.timelineAndMilestones() : null, TO_BE_CONFIRMED)
        );
    }

    public List<DeliverableItem> buildDeliverablesChecklist(
        EditableBrief brief,
        List<VerifiedRequirement> requirements,
        List<PrioritisedQuestion> questions
    ) {
        List<DeliverableItem> items = new ArrayList<>();
        int idx = 1;
        for (String deliverable : brief.deliverables()) {
            boolean isPlaceholder = TO_BE_CONFIRMED.equalsIgnoreCase(deliverable.trim());
            VerifiedRequirement matchedReq = isPlaceholder ? null : requirements.stream()
                .filter(r -> r.classification() == RequirementClassification.CONFIRMED
                    && r.sourceEvidence().verificationStatus() == VerificationStatus.VERIFIED
                    && (deliverable.toLowerCase(Locale.ROOT).contains(r.requirement().toLowerCase(Locale.ROOT))
                    || r.requirement().toLowerCase(Locale.ROOT).contains(deliverable.toLowerCase(Locale.ROOT))))
                .findFirst()
                .orElse(null);

            String status = matchedReq != null ? STATUS_CONFIRMED : STATUS_TO_BE_CONFIRMED;
            String sourceReason = matchedReq != null
                ? "Verified client request: " + matchedReq.requirement()
                : "Derived deliverable requiring client confirmation.";
            String relatedClarification = questions == null ? null : questions.stream()
                .filter(q -> q.relatedRequirement() != null
                    && deliverable.toLowerCase(Locale.ROOT).contains(q.relatedRequirement().toLowerCase(Locale.ROOT)))
                .map(PrioritisedQuestion::question)
                .findFirst()
                .orElse(null);

            items.add(new DeliverableItem(
                "del-" + (idx++),
                deliverable,
                deliverable,
                sourceReason,
                status,
                relatedClarification,
                false
            ));
        }
        return items;
    }

    private List<String> buildDeliverableDescriptions(AiDraftBrief aiDraft, List<String> confirmedScope) {
        if (aiDraft != null && aiDraft.deliverables() != null) {
            List<String> cleaned = aiDraft.deliverables().stream()
                .filter(s -> s != null && !s.isBlank())
                .map(String::trim)
                .toList();
            if (!cleaned.isEmpty()) {
                return cleaned;
            }
        }
        return confirmedScope;
    }

    private List<String> nonEmptyListOrDefault(List<String> values) {
        if (values == null) {
            return List.of(TO_BE_CONFIRMED);
        }
        List<String> cleaned = values.stream()
            .filter(s -> s != null && !s.isBlank())
            .map(String::trim)
            .toList();
        return cleaned.isEmpty() ? List.of(TO_BE_CONFIRMED) : cleaned;
    }

    private String nonBlankOrDefault(String value, String fallback) {
        return (value == null || value.isBlank()) ? fallback : value.trim();
    }
}
