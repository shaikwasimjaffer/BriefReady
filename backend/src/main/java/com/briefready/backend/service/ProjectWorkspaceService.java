package com.briefready.backend.service;

import com.briefready.backend.domain.EditableBrief;
import com.briefready.backend.domain.ProjectType;
import com.briefready.backend.dto.WorkspaceDtos.CreateProjectRequest;
import com.briefready.backend.dto.WorkspaceDtos.ProjectDetailResponse;
import com.briefready.backend.dto.WorkspaceDtos.ProjectSummaryDto;
import com.briefready.backend.dto.WorkspaceDtos.ProjectVersionDetailDto;
import com.briefready.backend.dto.WorkspaceDtos.ProjectVersionPayload;
import com.briefready.backend.dto.WorkspaceDtos.ProjectVersionSummaryDto;
import com.briefready.backend.dto.WorkspaceDtos.RequirementStateItem;
import com.briefready.backend.dto.WorkspaceDtos.SaveVersionRequest;
import com.briefready.backend.dto.WorkspaceDtos.UpdateProjectMetaRequest;
import com.briefready.backend.dto.WorkspaceDtos.VersionCompareResponse;
import com.briefready.backend.entity.ClientReviewEntity;
import com.briefready.backend.entity.ProjectEntity;
import com.briefready.backend.entity.ProjectVersionEntity;
import com.briefready.backend.entity.RequirementApprovalEntity;
import com.briefready.backend.exception.AiAnalysisException;
import com.briefready.backend.repository.ClientReviewRepository;
import com.briefready.backend.repository.ProjectRepository;
import com.briefready.backend.repository.ProjectVersionRepository;
import com.briefready.backend.repository.RequirementApprovalRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class ProjectWorkspaceService {

    private final ProjectRepository projectRepository;
    private final ProjectVersionRepository versionRepository;
    private final ClientReviewRepository clientReviewRepository;
    private final RequirementApprovalRepository approvalRepository;
    private final PayloadSerializationService serializationService;

    public ProjectWorkspaceService(
        ProjectRepository projectRepository,
        ProjectVersionRepository versionRepository,
        ClientReviewRepository clientReviewRepository,
        RequirementApprovalRepository approvalRepository,
        PayloadSerializationService serializationService
    ) {
        this.projectRepository = projectRepository;
        this.versionRepository = versionRepository;
        this.clientReviewRepository = clientReviewRepository;
        this.approvalRepository = approvalRepository;
        this.serializationService = serializationService;
    }

    public List<ProjectSummaryDto> listProjects(UUID ownerUserId) {
        List<ProjectEntity> projects = projectRepository.findByOwnerUserIdOrderByUpdatedAtDesc(ownerUserId);
        return projects.stream()
            .map(this::toSummaryDto)
            .toList();
    }

    public ProjectDetailResponse createProject(UUID ownerUserId, CreateProjectRequest request) {
        ProjectEntity project = new ProjectEntity();
        project.setOwnerUserId(ownerUserId);
        project.setTitle(request.title().trim());
        project.setClientName(trimOrNull(request.clientName()));
        project.setDescription(trimOrNull(request.description()));
        project.setStatus("ACTIVE");
        ProjectType pt = request.projectType() != null
            ? request.projectType()
            : request.initialPayload().requestedProjectType();
        project.setProjectType(pt != null ? pt.name() : ProjectType.AUTO_DETECT.name());
        project.setCurrentVersionNumber(1);
        project.setDemoSeed(false);
        project = projectRepository.save(project);

        String serialized = serializationService.serialize(request.initialPayload());
        ProjectVersionEntity v1 = new ProjectVersionEntity();
        v1.setProjectId(project.getId());
        v1.setVersionNumber(1);
        v1.setRawClientRequest(request.initialPayload().originalRequest());
        v1.setProjectType(pt != null ? pt.name() : null);
        v1.setResolvedProjectType(request.initialPayload().resolvedProjectType());
        v1.setAnalysisPayloadJson(serialized);
        v1.setContentHash(serializationService.sha256Hex(serialized));
        v1.setChangeSummary(
            request.changeSummary() != null && !request.changeSummary().isBlank()
                ? request.changeSummary().trim()
                : "Initial project save"
        );
        v1.setCreatedByUserId(ownerUserId);
        v1 = versionRepository.save(v1);

        return buildDetailResponse(project, v1, List.of(toVersionSummary(v1)), false);
    }

    public ProjectDetailResponse syncProject(UUID ownerUserId, UUID projectId, CreateProjectRequest request) {
        ProjectEntity existing = projectRepository.findById(projectId).orElse(null);
        if (existing != null) {
            if (!ownerUserId.equals(existing.getOwnerUserId())) {
                throw new AiAnalysisException(HttpStatus.NOT_FOUND, "Project was not found or access is denied.");
            }
            return getProjectDetail(ownerUserId, projectId);
        }

        ProjectEntity project = new ProjectEntity();
        project.setId(projectId);
        project.setOwnerUserId(ownerUserId);
        project.setTitle(request.title().trim());
        project.setClientName(trimOrNull(request.clientName()));
        project.setDescription(trimOrNull(request.description()));
        project.setStatus("ACTIVE");
        ProjectType pt = request.projectType() != null
            ? request.projectType()
            : request.initialPayload().requestedProjectType();
        project.setProjectType(pt != null ? pt.name() : ProjectType.AUTO_DETECT.name());
        project.setCurrentVersionNumber(1);
        project.setDemoSeed(false);
        project = projectRepository.save(project);

        String serialized = serializationService.serialize(request.initialPayload());
        ProjectVersionEntity v1 = new ProjectVersionEntity();
        v1.setProjectId(project.getId());
        v1.setVersionNumber(1);
        v1.setRawClientRequest(request.initialPayload().originalRequest());
        v1.setProjectType(pt != null ? pt.name() : null);
        v1.setResolvedProjectType(request.initialPayload().resolvedProjectType());
        v1.setAnalysisPayloadJson(serialized);
        v1.setContentHash(serializationService.sha256Hex(serialized));
        v1.setChangeSummary(
            request.changeSummary() != null && !request.changeSummary().isBlank()
                ? request.changeSummary().trim()
                : "Synced from browser workspace"
        );
        v1.setCreatedByUserId(ownerUserId);
        v1 = versionRepository.save(v1);

        return buildDetailResponse(project, v1, List.of(toVersionSummary(v1)), false);
    }

    public ProjectDetailResponse getProjectDetail(UUID ownerUserId, UUID projectId) {
        ProjectEntity project = requireOwnedProject(ownerUserId, projectId);
        List<ProjectVersionEntity> versions = versionRepository.findByProjectIdOrderByVersionNumberDesc(project.getId());
        if (versions.isEmpty()) {
            throw new AiAnalysisException(HttpStatus.NOT_FOUND, "Project has no saved versions.");
        }
        ProjectVersionEntity current = versions.stream()
            .filter(v -> v.getVersionNumber() == project.getCurrentVersionNumber())
            .findFirst()
            .orElse(versions.get(0));
        return buildDetailResponse(
            project,
            current,
            versions.stream().map(this::toVersionSummary).toList(),
            false
        );
    }

    public ProjectSummaryDto updateProjectMeta(UUID ownerUserId, UUID projectId, UpdateProjectMetaRequest request) {
        ProjectEntity project = requireOwnedProject(ownerUserId, projectId);
        project.setTitle(request.title().trim());
        project.setClientName(trimOrNull(request.clientName()));
        project.setDescription(trimOrNull(request.description()));
        if (request.status() != null && !request.status().isBlank()) {
            project.setStatus(request.status().trim().toUpperCase());
        }
        project = projectRepository.save(project);
        return toSummaryDto(project);
    }

    public void deleteProject(UUID ownerUserId, UUID projectId) {
        ProjectEntity project = requireOwnedProject(ownerUserId, projectId);
        projectRepository.delete(project);
    }

    public ProjectDetailResponse saveNewVersion(UUID ownerUserId, UUID projectId, SaveVersionRequest request) {
        ProjectEntity project = requireOwnedProject(ownerUserId, projectId);
        List<ProjectVersionEntity> existingVersions =
            versionRepository.findByProjectIdOrderByVersionNumberDesc(project.getId());
        ProjectVersionEntity latest = existingVersions.isEmpty() ? null : existingVersions.get(0);

        String serialized = serializationService.serialize(request.payload());
        String contentHash = serializationService.sha256Hex(serialized);

        if (latest != null && contentHash.equals(latest.getContentHash())) {
            return buildDetailResponse(
                project,
                latest,
                existingVersions.stream().map(this::toVersionSummary).toList(),
                true
            );
        }

        int nextVersion = (latest != null ? latest.getVersionNumber() : project.getCurrentVersionNumber()) + 1;
        ProjectVersionEntity saved = new ProjectVersionEntity();
        saved.setProjectId(project.getId());
        saved.setVersionNumber(nextVersion);
        saved.setRawClientRequest(request.payload().originalRequest());
        saved.setProjectType(
            request.payload().requestedProjectType() != null
                ? request.payload().requestedProjectType().name()
                : project.getProjectType()
        );
        saved.setResolvedProjectType(request.payload().resolvedProjectType());
        saved.setAnalysisPayloadJson(serialized);
        saved.setContentHash(contentHash);
        saved.setChangeSummary(
            request.changeSummary() != null && !request.changeSummary().isBlank()
                ? request.changeSummary().trim()
                : "Saved edits as v" + nextVersion
        );
        saved.setCreatedByUserId(ownerUserId);
        saved = versionRepository.save(saved);

        project.setCurrentVersionNumber(nextVersion);
        project.setProjectType(saved.getProjectType());
        project.setUpdatedAt(Instant.now());
        project = projectRepository.save(project);

        List<ProjectVersionSummaryDto> allSummaries = new ArrayList<>();
        allSummaries.add(toVersionSummary(saved));
        for (ProjectVersionEntity v : existingVersions) {
            allSummaries.add(toVersionSummary(v));
        }

        return buildDetailResponse(project, saved, allSummaries, false);
    }

    public ProjectVersionDetailDto getVersion(UUID ownerUserId, UUID projectId, int versionNumber) {
        ProjectEntity project = requireOwnedProject(ownerUserId, projectId);
        ProjectVersionEntity version = versionRepository.findByProjectIdAndVersionNumber(project.getId(), versionNumber)
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Project version v" + versionNumber + " was not found."));
        return toVersionDetail(version);
    }

    public ProjectDetailResponse restoreVersion(UUID ownerUserId, UUID projectId, int targetVersionNumber) {
        ProjectEntity project = requireOwnedProject(ownerUserId, projectId);
        ProjectVersionEntity target = versionRepository.findByProjectIdAndVersionNumber(project.getId(), targetVersionNumber)
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Project version v" + targetVersionNumber + " was not found."));

        List<ProjectVersionEntity> existingVersions =
            versionRepository.findByProjectIdOrderByVersionNumberDesc(project.getId());
        ProjectVersionEntity latest = existingVersions.isEmpty() ? target : existingVersions.get(0);

        if (target.getContentHash().equals(latest.getContentHash())) {
            return buildDetailResponse(
                project,
                latest,
                existingVersions.stream().map(this::toVersionSummary).toList(),
                true
            );
        }

        int nextVersion = latest.getVersionNumber() + 1;
        ProjectVersionEntity restored = new ProjectVersionEntity();
        restored.setProjectId(project.getId());
        restored.setVersionNumber(nextVersion);
        restored.setRawClientRequest(target.getRawClientRequest());
        restored.setProjectType(target.getProjectType());
        restored.setResolvedProjectType(target.getResolvedProjectType());
        restored.setAnalysisPayloadJson(target.getAnalysisPayloadJson());
        restored.setContentHash(target.getContentHash());
        restored.setChangeSummary("Restored from version v" + targetVersionNumber);
        restored.setCreatedByUserId(ownerUserId);
        restored = versionRepository.save(restored);

        project.setCurrentVersionNumber(nextVersion);
        project.setProjectType(restored.getProjectType());
        project.setUpdatedAt(Instant.now());
        project = projectRepository.save(project);

        List<ProjectVersionSummaryDto> allSummaries = new ArrayList<>();
        allSummaries.add(toVersionSummary(restored));
        for (ProjectVersionEntity v : existingVersions) {
            allSummaries.add(toVersionSummary(v));
        }

        return buildDetailResponse(project, restored, allSummaries, false);
    }

    public VersionCompareResponse compareVersions(UUID ownerUserId, UUID projectId, int leftNumber, int rightNumber) {
        ProjectEntity project = requireOwnedProject(ownerUserId, projectId);
        ProjectVersionEntity left = versionRepository.findByProjectIdAndVersionNumber(project.getId(), leftNumber)
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Version v" + leftNumber + " not found."));
        ProjectVersionEntity right = versionRepository.findByProjectIdAndVersionNumber(project.getId(), rightNumber)
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Version v" + rightNumber + " not found."));

        ProjectVersionPayload leftPayload = serializationService.deserialize(left.getAnalysisPayloadJson());
        ProjectVersionPayload rightPayload = serializationService.deserialize(right.getAnalysisPayloadJson());

        Map<String, String> leftReqs = indexRequirements(leftPayload.requirements());
        Map<String, String> rightReqs = indexRequirements(rightPayload.requirements());

        List<String> added = new ArrayList<>();
        List<String> removed = new ArrayList<>();
        List<String> changedClassifications = new ArrayList<>();

        for (Map.Entry<String, String> entry : rightReqs.entrySet()) {
            if (!leftReqs.containsKey(entry.getKey())) {
                added.add(entry.getKey());
            } else if (!Objects.equals(leftReqs.get(entry.getKey()), entry.getValue())) {
                changedClassifications.add(entry.getKey() + ": " + leftReqs.get(entry.getKey()) + " -> " + entry.getValue());
            }
        }
        for (String key : leftReqs.keySet()) {
            if (!rightReqs.containsKey(key)) {
                removed.add(key);
            }
        }

        List<String> changedBriefFields = diffBriefFields(leftPayload.brief(), rightPayload.brief());
        int delDelta = sizeOf(rightPayload.deliverablesChecklist()) - sizeOf(leftPayload.deliverablesChecklist());
        int qDelta = sizeOf(rightPayload.clarificationQuestions()) - sizeOf(leftPayload.clarificationQuestions());

        return new VersionCompareResponse(
            toVersionSummary(left),
            toVersionSummary(right),
            added,
            removed,
            changedClassifications,
            changedBriefFields,
            delDelta,
            qDelta
        );
    }

    public ProjectEntity requireOwnedProject(UUID ownerUserId, UUID projectId) {
        return projectRepository.findByIdAndOwnerUserId(projectId, ownerUserId)
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Project was not found or access is denied."));
    }

    public ProjectVersionEntity requireCurrentVersion(ProjectEntity project) {
        return versionRepository.findByProjectIdAndVersionNumber(project.getId(), project.getCurrentVersionNumber())
            .or(() -> versionRepository.findTopByProjectIdOrderByVersionNumberDesc(project.getId()))
            .orElseThrow(() -> new AiAnalysisException(HttpStatus.NOT_FOUND, "Project has no saved versions."));
    }

    public ProjectSummaryDto toSummaryDto(ProjectEntity project) {
        ProjectVersionEntity current = versionRepository
            .findByProjectIdAndVersionNumber(project.getId(), project.getCurrentVersionNumber())
            .or(() -> versionRepository.findTopByProjectIdOrderByVersionNumberDesc(project.getId()))
            .orElse(null);

        String resolvedType = current != null ? current.getResolvedProjectType() : project.getProjectType();
        int confirmed = 0;
        int unclear = 0;
        int missing = 0;
        int totalReqs = 0;
        if (current != null) {
            ProjectVersionPayload payload = serializationService.deserialize(current.getAnalysisPayloadJson());
            if (payload.requirements() != null) {
                totalReqs = payload.requirements().size();
                for (RequirementStateItem item : payload.requirements()) {
                    if (item.classification() == com.briefready.backend.domain.RequirementClassification.CONFIRMED) {
                        confirmed++;
                    } else if (item.classification() == com.briefready.backend.domain.RequirementClassification.UNCLEAR) {
                        unclear++;
                    } else if (item.classification() == com.briefready.backend.domain.RequirementClassification.MISSING) {
                        missing++;
                    }
                }
            }
        }

        List<ClientReviewEntity> reviews = clientReviewRepository.findByProjectIdOrderByCreatedAtDesc(project.getId());
        Instant now = Instant.now();
        int openReviews = (int) reviews.stream()
            .filter(r -> r.getRevokedAt() == null && (r.getExpiresAt() == null || r.getExpiresAt().isAfter(now)))
            .count();

        int approved = 0;
        int changesReq = 0;
        int rejected = 0;
        Set<String> decidedKeys = new LinkedHashSet<>();
        if (current != null) {
            List<RequirementApprovalEntity> approvals = approvalRepository.findByProjectVersionId(current.getId());
            Map<String, String> latestByReq = new LinkedHashMap<>();
            for (RequirementApprovalEntity app : approvals) {
                latestByReq.put(app.getRequirementKey(), app.getStatus());
            }
            for (Map.Entry<String, String> entry : latestByReq.entrySet()) {
                decidedKeys.add(entry.getKey());
                switch (entry.getValue()) {
                    case "APPROVED" -> approved++;
                    case "CHANGES_REQUESTED" -> changesReq++;
                    case "REJECTED" -> rejected++;
                    default -> {
                    }
                }
            }
        }
        int pending = Math.max(0, totalReqs - (approved + changesReq + rejected));

        return new ProjectSummaryDto(
            project.getId(),
            project.getTitle(),
            project.getClientName(),
            project.getDescription(),
            project.getStatus(),
            project.getProjectType(),
            resolvedType,
            project.getCurrentVersionNumber(),
            project.isDemoSeed(),
            project.getCreatedAt(),
            project.getUpdatedAt(),
            confirmed,
            unclear,
            missing,
            openReviews,
            approved,
            changesReq,
            rejected,
            pending
        );
    }

    private ProjectDetailResponse buildDetailResponse(
        ProjectEntity project,
        ProjectVersionEntity current,
        List<ProjectVersionSummaryDto> versions,
        boolean duplicateSkipped
    ) {
        return new ProjectDetailResponse(
            toSummaryDto(project),
            toVersionDetail(current),
            versions,
            duplicateSkipped
        );
    }

    private ProjectVersionSummaryDto toVersionSummary(ProjectVersionEntity entity) {
        return new ProjectVersionSummaryDto(
            entity.getId(),
            entity.getVersionNumber(),
            entity.getProjectType(),
            entity.getResolvedProjectType(),
            entity.getChangeSummary(),
            entity.getContentHash(),
            entity.getCreatedAt()
        );
    }

    private ProjectVersionDetailDto toVersionDetail(ProjectVersionEntity entity) {
        return new ProjectVersionDetailDto(
            entity.getId(),
            entity.getProjectId(),
            entity.getVersionNumber(),
            entity.getRawClientRequest(),
            entity.getProjectType(),
            entity.getResolvedProjectType(),
            entity.getChangeSummary(),
            entity.getContentHash(),
            entity.getCreatedAt(),
            serializationService.deserialize(entity.getAnalysisPayloadJson())
        );
    }

    private Map<String, String> indexRequirements(List<RequirementStateItem> requirements) {
        Map<String, String> indexed = new LinkedHashMap<>();
        if (requirements == null) {
            return indexed;
        }
        for (RequirementStateItem item : requirements) {
            if (item != null && item.requirement() != null) {
                indexed.put(
                    item.requirement().trim(),
                    item.classification() != null ? item.classification().name() : "UNKNOWN"
                );
            }
        }
        return indexed;
    }

    private List<String> diffBriefFields(EditableBrief left, EditableBrief right) {
        if (left == null || right == null) {
            return List.of();
        }
        List<String> changed = new ArrayList<>();
        checkField(changed, "Project Overview", left.projectOverview(), right.projectOverview());
        checkField(changed, "Project Objective", left.projectObjective(), right.projectObjective());
        checkField(changed, "Target Users", left.targetUsers(), right.targetUsers());
        checkField(changed, "Confirmed Requirements", left.confirmedRequirements(), right.confirmedRequirements());
        checkField(changed, "Unclear Requirements", left.unclearRequirements(), right.unclearRequirements());
        checkField(changed, "Missing Information", left.missingInformation(), right.missingInformation());
        checkField(changed, "Functional Requirements", left.functionalRequirements(), right.functionalRequirements());
        checkField(changed, "Non-Functional Requirements", left.nonFunctionalRequirements(), right.nonFunctionalRequirements());
        checkField(changed, "Technical Constraints", left.technicalConstraints(), right.technicalConstraints());
        checkField(changed, "Deliverables", left.deliverables(), right.deliverables());
        checkField(changed, "Dependencies", left.dependencies(), right.dependencies());
        checkField(changed, "Clarification Questions", left.clarificationQuestions(), right.clarificationQuestions());
        checkField(changed, "Assumptions Requiring Confirmation", left.assumptionsRequiringConfirmation(), right.assumptionsRequiringConfirmation());
        checkField(changed, "Acceptance Criteria", left.acceptanceCriteria(), right.acceptanceCriteria());
        checkField(changed, "Open Decisions", left.openDecisions(), right.openDecisions());
        checkField(changed, "Timeline & Milestones", left.timelineAndMilestones(), right.timelineAndMilestones());
        return changed;
    }

    private void checkField(List<String> changed, String label, Object a, Object b) {
        if (!Objects.equals(a, b)) {
            changed.add(label);
        }
    }

    private int sizeOf(List<?> list) {
        return list == null ? 0 : list.size();
    }

    private String trimOrNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
