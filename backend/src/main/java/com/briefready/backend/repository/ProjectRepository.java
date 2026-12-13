package com.briefready.backend.repository;

import com.briefready.backend.entity.ProjectEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public class ProjectRepository {

    private final InMemoryBriefReadyStore store;

    public ProjectRepository(InMemoryBriefReadyStore store) {
        this.store = store;
    }

    public ProjectEntity save(ProjectEntity project) {
        return store.saveProject(project);
    }

    public Optional<ProjectEntity> findById(UUID id) {
        return store.findProjectById(id);
    }

    public List<ProjectEntity> findByOwnerUserIdOrderByUpdatedAtDesc(UUID ownerUserId) {
        return store.findProjectsByOwnerOrderByUpdatedDesc(ownerUserId);
    }

    public Optional<ProjectEntity> findByIdAndOwnerUserId(UUID id, UUID ownerUserId) {
        return store.findProjectByIdAndOwner(id, ownerUserId);
    }

    public void delete(ProjectEntity project) {
        store.deleteProject(project);
    }

    public void deleteAll(Iterable<ProjectEntity> items) {
        store.deleteAllProjects(items);
    }

    public void deleteByOwnerUserIdAndDemoSeedTrue(UUID ownerUserId) {
        store.deleteDemoProjectsByOwner(ownerUserId);
    }

    public void flush() {
        // In-memory store writes immediately.
    }
}
