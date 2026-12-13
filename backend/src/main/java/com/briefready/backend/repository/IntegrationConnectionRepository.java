package com.briefready.backend.repository;

import com.briefready.backend.entity.IntegrationConnectionEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public class IntegrationConnectionRepository {

    private final InMemoryBriefReadyStore store;

    public IntegrationConnectionRepository(InMemoryBriefReadyStore store) {
        this.store = store;
    }

    public IntegrationConnectionEntity save(IntegrationConnectionEntity conn) {
        return store.saveConnection(conn);
    }

    public Optional<IntegrationConnectionEntity> findById(UUID id) {
        return store.findConnectionById(id);
    }

    public List<IntegrationConnectionEntity> findByOwnerUserIdOrderByCreatedAtDesc(UUID ownerUserId) {
        return store.findConnectionsByOwnerOrderByCreatedDesc(ownerUserId);
    }

    public Optional<IntegrationConnectionEntity> findByIdAndOwnerUserId(UUID id, UUID ownerUserId) {
        return store.findConnectionByIdAndOwner(id, ownerUserId);
    }

    public void delete(IntegrationConnectionEntity conn) {
        store.deleteConnection(conn);
    }
}
