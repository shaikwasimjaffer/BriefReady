package com.briefready.backend.repository;

import com.briefready.backend.entity.RequirementApprovalEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RequirementApprovalRepository extends JpaRepository<RequirementApprovalEntity, UUID> {
    List<RequirementApprovalEntity> findByClientReviewIdOrderByDecidedAtAsc(UUID clientReviewId);
    List<RequirementApprovalEntity> findByProjectVersionId(UUID projectVersionId);
    Optional<RequirementApprovalEntity> findByClientReviewIdAndRequirementKey(UUID clientReviewId, String requirementKey);
}
