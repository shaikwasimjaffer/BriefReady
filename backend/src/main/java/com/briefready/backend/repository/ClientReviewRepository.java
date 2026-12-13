package com.briefready.backend.repository;

import com.briefready.backend.entity.ClientReviewEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public class ClientReviewRepository {

    private final InMemoryBriefReadyStore store;

    public ClientReviewRepository(InMemoryBriefReadyStore store) {
        this.store = store;
    }

    public ClientReviewEntity save(ClientReviewEntity review) {
        return store.saveReview(review);
    }

    public Optional<ClientReviewEntity> findById(UUID id) {
        return store.findReviewById(id);
    }

    public Optional<ClientReviewEntity> findByTokenHash(String tokenHash) {
        return store.findReviewByTokenHash(tokenHash);
    }

    public List<ClientReviewEntity> findByProjectIdOrderByCreatedAtDesc(UUID projectId) {
        return store.findReviewsByProjectOrderByCreatedDesc(projectId);
    }

    public List<ClientReviewEntity> findByProjectIdInOrderByCreatedAtDesc(List<UUID> projectIds) {
        return store.findReviewsByProjectIdsOrderByCreatedDesc(projectIds);
    }

    public Optional<ClientReviewEntity> findByIdAndProjectId(UUID id, UUID projectId) {
        return store.findReviewByIdAndProject(id, projectId);
    }
}
