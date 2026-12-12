package com.briefready.backend.repository;

import com.briefready.backend.entity.ReviewCommentEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReviewCommentRepository extends JpaRepository<ReviewCommentEntity, UUID> {
    List<ReviewCommentEntity> findByClientReviewIdOrderByCreatedAtAsc(UUID clientReviewId);
    List<ReviewCommentEntity> findByProjectVersionIdOrderByCreatedAtAsc(UUID projectVersionId);
}
