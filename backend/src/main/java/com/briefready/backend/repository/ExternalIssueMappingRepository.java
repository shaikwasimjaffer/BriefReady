package com.briefready.backend.repository;

import com.briefready.backend.entity.ExternalIssueMappingEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public class ExternalIssueMappingRepository {

    private final InMemoryBriefReadyStore store;

    public ExternalIssueMappingRepository(InMemoryBriefReadyStore store) {
        this.store = store;
    }

    public ExternalIssueMappingEntity save(ExternalIssueMappingEntity mapping) {
        return store.saveMapping(mapping);
    }

    public List<ExternalIssueMappingEntity> findByProjectIdOrderByCreatedAtDesc(UUID projectId) {
        return store.findMappingsByProjectOrderByCreatedDesc(projectId);
    }

    public Optional<ExternalIssueMappingEntity> findExistingMapping(
        UUID projectId,
        String provider,
        String targetKey,
        String requirementKey
    ) {
        return store.findExistingMapping(projectId, provider, targetKey, requirementKey);
    }
}
