package com.briefready.backend.repository;

import com.briefready.backend.entity.ClarificationResponseEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClarificationResponseRepository extends JpaRepository<ClarificationResponseEntity, UUID> {
    List<ClarificationResponseEntity> findByClientReviewIdOrderByRespondedAtAsc(UUID clientReviewId);
    List<ClarificationResponseEntity> findByProjectVersionId(UUID projectVersionId);
    Optional<ClarificationResponseEntity> findByClientReviewIdAndQuestionId(UUID clientReviewId, String questionId);
}
