package com.briefready.backend.repository;

import com.briefready.backend.entity.RequirementApprovalEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public class RequirementApprovalRepository {

    private final InMemoryBriefReadyStore store;

    public RequirementApprovalRepository(InMemoryBriefReadyStore store) {
        this.store = store;
    }

    public RequirementApprovalEntity save(RequirementApprovalEntity approval) {
        return store.saveApproval(approval);
    }

    public List<RequirementApprovalEntity> findByClientReviewIdOrderByDecidedAtAsc(UUID clientReviewId) {
        return store.findApprovalsByReviewOrderByDecidedAsc(clientReviewId);
    }

    public List<RequirementApprovalEntity> findByProjectVersionId(UUID projectVersionId) {
        return store.findApprovalsByVersion(projectVersionId);
    }

    public Optional<RequirementApprovalEntity> findByClientReviewIdAndRequirementKey(UUID clientReviewId, String requirementKey) {
        return store.findApprovalByReviewAndKey(clientReviewId, requirementKey);
    }
}
