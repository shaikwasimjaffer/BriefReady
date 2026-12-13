package com.briefready.backend.service;

import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.domain.VerificationStatus;
import com.briefready.backend.dto.IntegrationDtos.ConnectionTestResponse;
import com.briefready.backend.dto.IntegrationDtos.CreateIntegrationRequest;
import com.briefready.backend.dto.IntegrationDtos.ExportIssueResultItem;
import com.briefready.backend.dto.IntegrationDtos.ExportIssuesRequest;
import com.briefready.backend.dto.IntegrationDtos.ExportIssuesResponse;
import com.briefready.backend.dto.IntegrationDtos.ExternalIssueMappingDto;
import com.briefready.backend.dto.IntegrationDtos.IntegrationConnectionDto;
import com.briefready.backend.dto.IntegrationDtos.IntegrationProvider;
import com.briefready.backend.dto.IntegrationDtos.IntegrationTargetDto;
import com.briefready.backend.dto.WorkspaceDtos.ProjectVersionPayload;
import com.briefready.backend.dto.WorkspaceDtos.RequirementStateItem;
import com.briefready.backend.entity.ExternalIssueMappingEntity;
import com.briefready.backend.entity.IntegrationConnectionEntity;
import com.briefready.backend.entity.ProjectEntity;
import com.briefready.backend.entity.ProjectVersionEntity;
import com.briefready.backend.exception.AiAnalysisException;
import com.briefready.backend.repository.ExternalIssueMappingRepository;
import com.briefready.backend.repository.IntegrationConnectionRepository;
import com.briefready.backend.repository.ProjectVersionRepository;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class IntegrationService {

    private final IntegrationConnectionRepository connectionRepository;
    private final ExternalIssueMappingRepository mappingRepository;
    private final ProjectWorkspaceService workspaceService;
    private final ProjectVersionRepository versionRepository;
    private final PayloadSerializationService serializationService;
    private final IntegrationCryptoService cryptoService;
    private final PmProviderClient providerClient;
    private final ConcurrentHashMap<UUID, Object> projectExportLocks = new ConcurrentHashMap<>();

    public IntegrationService(
        IntegrationConnectionRepository connectionRepository,
        ExternalIssueMappingRepository mappingRepository,
        ProjectWorkspaceService workspaceService,
        ProjectVersionRepository versionRepository,
        PayloadSerializationService serializationService,
        IntegrationCryptoService cryptoService,
        PmProviderClient providerClient
    ) {
        this.connectionRepository = connectionRepository;
        this.mappingRepository = mappingRepository;
        this.workspaceService = workspaceService;
        this.versionRepository = versionRepository;
        this.serializationService = serializationService;
        this.cryptoService = cryptoService;
        this.providerClient = providerClient;
    }

    public List<IntegrationConnectionDto> listConnections(UUID ownerUserId) {
        return connectionRepository.findByOwnerUserIdOrderByCreatedAtDesc(ownerUserId)
            .stream()
            .map(this::toDto)
            .toList();
    }

    public IntegrationConnectionDto createConnection(UUID ownerUserId, CreateIntegrationRequest request) {
        String normalizedSiteUrl = null;
        if (request.provider() == IntegrationProvider.JIRA) {
            normalizedSiteUrl = HttpPmProviderClient.sanitizeAndValidateSiteUrl(request.siteUrl());
            if (request.accountEmail() == null || request.accountEmail().isBlank()) {
                throw new AiAnalysisException(HttpStatus.BAD_REQUEST, "Jira Cloud account email is required.");
            }
        }
        String encrypted = cryptoService.encrypt(request.apiToken().trim());
        IntegrationConnectionEntity entity = new IntegrationConnectionEntity();
        entity.setOwnerUserId(ownerUserId);
        entity.setProvider(request.provider().name());
        entity.setDisplayName(request.displayName().trim());
        entity.setSiteUrl(normalizedSiteUrl);
        entity.setAccountEmail(request.accountEmail() != null && !request.accountEmail().isBlank() ? request.accountEmail().trim() : null);
        entity.setEncryptedSecretBlob(encrypted);
        entity.setSecretHint(cryptoService.maskHint(request.apiToken()));
        entity = connectionRepository.save(entity);
        return toDto(entity);
    }

    public void deleteConnection(UUID ownerUserId, UUID connectionId) {
        IntegrationConnectionEntity conn = requireOwnedConnection(ownerUserId, connectionId);
        connectionRepository.delete(conn);
    }

    public ConnectionTestResponse testConnection(UUID ownerUserId, UUID connectionId) {
        IntegrationConnectionEntity conn = requireOwnedConnection(ownerUserId, connectionId);
        String token = cryptoService.decrypt(conn.getEncryptedSecretBlob());
        return providerClient.testConnection(
            IntegrationProvider.valueOf(conn.getProvider()),
            conn.getSiteUrl(),
            conn.getAccountEmail(),
            token
        );
    }

    public List<IntegrationTargetDto> listTargets(UUID ownerUserId, UUID connectionId) {
        IntegrationConnectionEntity conn = requireOwnedConnection(ownerUserId, connectionId);
        String token = cryptoService.decrypt(conn.getEncryptedSecretBlob());
        return providerClient.listTargets(
            IntegrationProvider.valueOf(conn.getProvider()),
            conn.getSiteUrl(),
            conn.getAccountEmail(),
            token
        );
    }

    public List<ExternalIssueMappingDto> listMappings(UUID ownerUserId, UUID projectId) {
        workspaceService.requireOwnedProject(ownerUserId, projectId);
        return mappingRepository.findByProjectIdOrderByCreatedAtDesc(projectId)
            .stream()
            .map(this::toMappingDto)
            .toList();
    }

    public ExportIssuesResponse exportConfirmedRequirements(
        UUID ownerUserId,
        UUID projectId,
        ExportIssuesRequest request
    ) {
        ProjectEntity project = workspaceService.requireOwnedProject(ownerUserId, projectId);
        IntegrationConnectionEntity conn = requireOwnedConnection(ownerUserId, request.connectionId());
        IntegrationProvider provider = IntegrationProvider.valueOf(conn.getProvider());

        int targetVersionNumber = request.projectVersionNumber() != null
            ? request.projectVersionNumber()
            : project.getCurrentVersionNumber();
        ProjectVersionEntity version = versionRepository.findByProjectIdAndVersionNumber(project.getId(), targetVersionNumber)
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Target project version was not found."));
        ProjectVersionPayload payload = serializationService.deserialize(version.getAnalysisPayloadJson());

        Map<String, RequirementStateItem> reqByKey = new LinkedHashMap<>();
        if (payload.requirements() != null) {
            for (int i = 0; i < payload.requirements().size(); i++) {
                reqByKey.put(ClientCollaborationService.requirementKeyAt(i), payload.requirements().get(i));
            }
        }

        String secretToken = cryptoService.decrypt(conn.getEncryptedSecretBlob());
        String targetKey = request.targetKey().trim();

        List<ExportIssueResultItem> results = new ArrayList<>();
        int created = 0;
        int alreadyExported = 0;
        int skippedInvalid = 0;
        int failed = 0;

        Object exportLock = projectExportLocks.computeIfAbsent(project.getId(), ignored -> new Object());
        synchronized (exportLock) {
            for (String rawKey : request.requirementKeys().stream().distinct().toList()) {
                String key = rawKey == null ? "" : rawKey.trim();
                RequirementStateItem req = reqByKey.get(key);
                if (req == null) {
                    skippedInvalid++;
                    results.add(new ExportIssueResultItem(key, key, "SKIPPED_INVALID", null, null, "Requirement not found in project version v" + targetVersionNumber + "."));
                    continue;
                }
                if (!isEligibleForExport(req)) {
                    skippedInvalid++;
                    results.add(new ExportIssueResultItem(
                        key,
                        req.requirement(),
                        "SKIPPED_UNCONFIRMED",
                        null,
                        null,
                        "Only CONFIRMED and evidence-verified (or human-reviewed) requirements can be exported to PM trackers."
                    ));
                    continue;
                }

                Optional<ExternalIssueMappingEntity> existing = mappingRepository
                    .findExistingMapping(
                        project.getId(),
                        provider.name(),
                        targetKey,
                        key
                    );
                if (existing.isPresent()) {
                    alreadyExported++;
                    ExternalIssueMappingEntity map = existing.get();
                    results.add(new ExportIssueResultItem(
                        key,
                        req.requirement(),
                        "ALREADY_EXPORTED",
                        map.getExternalIssueKey(),
                        map.getExternalIssueUrl(),
                        "Skipped duplicate creation; previously exported as " + map.getExternalIssueKey() + "."
                    ));
                    continue;
                }

                String summary = req.requirement();
                String description = buildIssueDescription(project, version, req);
                try {
                    PmProviderClient.CreatedRemoteIssue remote = providerClient.createIssue(
                        provider,
                        conn.getSiteUrl(),
                        conn.getAccountEmail(),
                        secretToken,
                        targetKey,
                        request.issueType(),
                        summary,
                        description
                    );

                    ExternalIssueMappingEntity mapping = new ExternalIssueMappingEntity();
                    mapping.setProjectId(project.getId());
                    mapping.setProjectVersionId(version.getId());
                    mapping.setIntegrationConnectionId(conn.getId());
                    mapping.setProvider(provider.name());
                    mapping.setRequirementKey(key);
                    mapping.setExternalProjectOrTeamKey(targetKey);
                    mapping.setExternalIssueId(remote.id());
                    mapping.setExternalIssueKey(remote.key());
                    mapping.setExternalIssueUrl(remote.url());
                    mappingRepository.save(mapping);

                    created++;
                    results.add(new ExportIssueResultItem(
                        key,
                        req.requirement(),
                        "CREATED",
                        remote.key(),
                        remote.url(),
                        "Created external issue " + remote.key() + "."
                    ));
                } catch (AiAnalysisException ex) {
                    failed++;
                    String msg = ex.getMessage() != null && ex.getMessage().toLowerCase().contains("timed out")
                        ? "Upstream request timed out — verify in Jira/Linear before retrying to avoid duplicate creation."
                        : ex.getMessage();
                    results.add(new ExportIssueResultItem(key, req.requirement(), "FAILED", null, null, msg));
                }
            }
        }

        List<ExternalIssueMappingDto> allMappings = listMappings(ownerUserId, project.getId());
        return new ExportIssuesResponse(
            project.getId(),
            version.getVersionNumber(),
            provider,
            targetKey,
            created,
            alreadyExported,
            skippedInvalid,
            failed,
            results,
            allMappings
        );
    }

    private boolean isEligibleForExport(RequirementStateItem item) {
        if (item.classification() != RequirementClassification.CONFIRMED) {
            return false;
        }
        VerificationStatus status = item.sourceEvidence() != null
            ? item.sourceEvidence().verificationStatus()
            : VerificationStatus.UNVERIFIED;
        return status == VerificationStatus.VERIFIED
            || status == VerificationStatus.POSITION_CORRECTED
            || item.reviewed();
    }

    private String buildIssueDescription(
        ProjectEntity project,
        ProjectVersionEntity version,
        RequirementStateItem item
    ) {
        StringBuilder sb = new StringBuilder();
        sb.append("BriefReady Verified Requirement Export\n");
        sb.append("Project: ").append(project.getTitle()).append(" (v").append(version.getVersionNumber()).append(")\n");
        sb.append("Classification: ").append(item.classification()).append("\n");
        if (item.semanticCategory() != null) {
            sb.append("Semantic Role: ").append(item.semanticCategory().displayName()).append("\n");
        }
        if (item.sourceEvidence() != null && item.sourceEvidence().sourceQuote() != null) {
            sb.append("Verified Client Quote: \"").append(item.sourceEvidence().sourceQuote()).append("\" (")
                .append(item.sourceEvidence().verificationStatus()).append(")\n");
        }
        if (item.reason() != null && !item.reason().isBlank()) {
            sb.append("Context / Rationale: ").append(item.reason()).append("\n");
        }
        return sb.toString();
    }

    private IntegrationConnectionEntity requireOwnedConnection(UUID ownerUserId, UUID connectionId) {
        return connectionRepository.findByIdAndOwnerUserId(connectionId, ownerUserId)
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Integration connection was not found."));
    }

    private IntegrationConnectionDto toDto(IntegrationConnectionEntity e) {
        return new IntegrationConnectionDto(
            e.getId(),
            IntegrationProvider.valueOf(e.getProvider()),
            e.getDisplayName(),
            e.getSiteUrl(),
            e.getAccountEmail(),
            e.getSecretHint(),
            e.getCreatedAt(),
            e.getUpdatedAt()
        );
    }

    private ExternalIssueMappingDto toMappingDto(ExternalIssueMappingEntity e) {
        return new ExternalIssueMappingDto(
            e.getId(),
            e.getProjectId(),
            e.getProjectVersionId(),
            e.getIntegrationConnectionId(),
            IntegrationProvider.valueOf(e.getProvider()),
            e.getRequirementKey(),
            e.getExternalProjectOrTeamKey(),
            e.getExternalIssueId(),
            e.getExternalIssueKey(),
            e.getExternalIssueUrl(),
            e.getCreatedAt()
        );
    }
}
