package com.briefready.backend.repository;

import com.briefready.backend.entity.ProjectEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProjectRepository extends JpaRepository<ProjectEntity, UUID> {
    List<ProjectEntity> findByOwnerUserIdOrderByUpdatedAtDesc(UUID ownerUserId);
    Optional<ProjectEntity> findByIdAndOwnerUserId(UUID id, UUID ownerUserId);
    void deleteByOwnerUserIdAndDemoSeedTrue(UUID ownerUserId);
}
