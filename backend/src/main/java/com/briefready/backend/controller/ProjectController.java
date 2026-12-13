package com.briefready.backend.controller;

import com.briefready.backend.dto.WorkspaceDtos.CreateProjectRequest;
import com.briefready.backend.dto.WorkspaceDtos.ProjectDetailResponse;
import com.briefready.backend.dto.WorkspaceDtos.ProjectSummaryDto;
import com.briefready.backend.dto.WorkspaceDtos.ProjectVersionDetailDto;
import com.briefready.backend.dto.WorkspaceDtos.SaveVersionRequest;
import com.briefready.backend.dto.WorkspaceDtos.UpdateProjectMetaRequest;
import com.briefready.backend.dto.WorkspaceDtos.VersionCompareResponse;
import com.briefready.backend.security.BriefReadyUserPrincipal;
import com.briefready.backend.service.ProjectWorkspaceService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {

    private final ProjectWorkspaceService workspaceService;

    public ProjectController(ProjectWorkspaceService workspaceService) {
        this.workspaceService = workspaceService;
    }

    @GetMapping
    public List<ProjectSummaryDto> list(@AuthenticationPrincipal BriefReadyUserPrincipal user) {
        return workspaceService.listProjects(user.getUserId());
    }

    @PostMapping
    public ResponseEntity<ProjectDetailResponse> create(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @Valid @RequestBody CreateProjectRequest request
    ) {
        ProjectDetailResponse created = workspaceService.createProject(user.getUserId(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{projectId}/sync")
    public ProjectDetailResponse sync(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID projectId,
        @Valid @RequestBody CreateProjectRequest request
    ) {
        return workspaceService.syncProject(user.getUserId(), projectId, request);
    }

    @GetMapping("/{projectId}")
    public ProjectDetailResponse detail(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID projectId
    ) {
        return workspaceService.getProjectDetail(user.getUserId(), projectId);
    }

    @PatchMapping("/{projectId}")
    public ProjectSummaryDto updateMeta(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID projectId,
        @Valid @RequestBody UpdateProjectMetaRequest request
    ) {
        return workspaceService.updateProjectMeta(user.getUserId(), projectId, request);
    }

    @DeleteMapping("/{projectId}")
    public Map<String, Object> delete(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID projectId
    ) {
        workspaceService.deleteProject(user.getUserId(), projectId);
        return Map.of("deleted", true, "projectId", projectId);
    }

    @PostMapping("/{projectId}/versions")
    public ProjectDetailResponse saveVersion(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID projectId,
        @Valid @RequestBody SaveVersionRequest request
    ) {
        return workspaceService.saveNewVersion(user.getUserId(), projectId, request);
    }

    @GetMapping("/{projectId}/versions/{versionNumber}")
    public ProjectVersionDetailDto getVersion(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID projectId,
        @PathVariable int versionNumber
    ) {
        return workspaceService.getVersion(user.getUserId(), projectId, versionNumber);
    }

    @PostMapping("/{projectId}/versions/{versionNumber}/restore")
    public ProjectDetailResponse restoreVersion(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID projectId,
        @PathVariable int versionNumber
    ) {
        return workspaceService.restoreVersion(user.getUserId(), projectId, versionNumber);
    }

    @GetMapping("/{projectId}/versions/compare")
    public VersionCompareResponse compareVersions(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID projectId,
        @RequestParam int left,
        @RequestParam int right
    ) {
        return workspaceService.compareVersions(user.getUserId(), projectId, left, right);
    }
}
