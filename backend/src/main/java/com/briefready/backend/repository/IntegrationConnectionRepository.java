package com.briefready.backend.repository;

import com.briefready.backend.entity.IntegrationConnectionEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface IntegrationConnectionRepository extends JpaRepository<IntegrationConnectionEntity, UUID> {
    List<IntegrationConnectionEntity> findByOwnerUserIdOrderByCreatedAtDesc(UUID ownerUserId);
    Optional<IntegrationConnectionEntity> findByIdAndOwnerUserId(UUID id, UUID ownerUserId);
}
