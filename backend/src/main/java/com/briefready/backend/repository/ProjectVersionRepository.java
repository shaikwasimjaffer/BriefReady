package com.briefready.backend.repository;

import com.briefready.backend.entity.ProjectVersionEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProjectVersionRepository extends JpaRepository<ProjectVersionEntity, UUID> {
    List<ProjectVersionEntity> findByProjectIdOrderByVersionNumberDesc(UUID projectId);
    Optional<ProjectVersionEntity> findByIdAndProjectId(UUID id, UUID projectId);
    Optional<ProjectVersionEntity> findTopByProjectIdOrderByVersionNumberDesc(UUID projectId);
    Optional<ProjectVersionEntity> findByProjectIdAndVersionNumber(UUID projectId, int versionNumber);
}
