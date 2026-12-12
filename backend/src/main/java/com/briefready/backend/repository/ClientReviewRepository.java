package com.briefready.backend.repository;

import com.briefready.backend.entity.ClientReviewEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClientReviewRepository extends JpaRepository<ClientReviewEntity, UUID> {
    Optional<ClientReviewEntity> findByTokenHash(String tokenHash);
    List<ClientReviewEntity> findByProjectIdOrderByCreatedAtDesc(UUID projectId);
    List<ClientReviewEntity> findByProjectIdInOrderByCreatedAtDesc(List<UUID> projectIds);
    Optional<ClientReviewEntity> findByIdAndProjectId(UUID id, UUID projectId);
}
