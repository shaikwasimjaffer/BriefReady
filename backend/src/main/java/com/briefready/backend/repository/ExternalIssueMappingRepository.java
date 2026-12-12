package com.briefready.backend.repository;

import com.briefready.backend.entity.ExternalIssueMappingEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ExternalIssueMappingRepository extends JpaRepository<ExternalIssueMappingEntity, UUID> {
    List<ExternalIssueMappingEntity> findByProjectIdOrderByCreatedAtDesc(UUID projectId);

    @Query("""
        SELECT m FROM ExternalIssueMappingEntity m
        WHERE m.projectId = :projectId
          AND m.provider = :provider
          AND m.externalProjectOrTeamKey = :targetKey
          AND m.requirementKey = :requirementKey
        """)
    Optional<ExternalIssueMappingEntity> findExistingMapping(
        @Param("projectId") UUID projectId,
        @Param("provider") String provider,
        @Param("targetKey") String targetKey,
        @Param("requirementKey") String requirementKey
    );
}
