package com.briefready.backend.repository;

import com.briefready.backend.entity.ProjectVersionEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public class ProjectVersionRepository {

    private final InMemoryBriefReadyStore store;

    public ProjectVersionRepository(InMemoryBriefReadyStore store) {
        this.store = store;
    }

    public ProjectVersionEntity save(ProjectVersionEntity version) {
        return store.saveVersion(version);
    }

    public Optional<ProjectVersionEntity> findById(UUID id) {
        return store.findVersionById(id);
    }

    public List<ProjectVersionEntity> findByProjectIdOrderByVersionNumberDesc(UUID projectId) {
        return store.findVersionsByProjectOrderByNumberDesc(projectId);
    }

    public Optional<ProjectVersionEntity> findByIdAndProjectId(UUID id, UUID projectId) {
        return store.findVersionByIdAndProject(id, projectId);
    }

    public Optional<ProjectVersionEntity> findTopByProjectIdOrderByVersionNumberDesc(UUID projectId) {
        return store.findTopVersionByProject(projectId);
    }

    public Optional<ProjectVersionEntity> findByProjectIdAndVersionNumber(UUID projectId, int versionNumber) {
        return store.findVersionByProjectAndNumber(projectId, versionNumber);
    }
}
