package com.briefready.backend.controller;

import com.briefready.backend.entity.ProjectEntity;
import com.briefready.backend.entity.ProjectVersionEntity;
import com.briefready.backend.security.BriefReadyUserPrincipal;
import com.briefready.backend.service.DocumentExportService;
import com.briefready.backend.service.ProjectWorkspaceService;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/projects/{projectId}/export")
public class ExportController {

    private final ProjectWorkspaceService workspaceService;
    private final DocumentExportService exportService;

    public ExportController(
        ProjectWorkspaceService workspaceService,
        DocumentExportService exportService
    ) {
        this.workspaceService = workspaceService;
        this.exportService = exportService;
    }

    @GetMapping("/pdf")
    public ResponseEntity<byte[]> exportPdf(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID projectId,
        @RequestParam(required = false) Integer version
    ) {
        ProjectEntity project = workspaceService.requireOwnedProject(user.getUserId(), projectId);
        int targetVersion = version != null ? version : project.getCurrentVersionNumber();
        var versionDetail = workspaceService.getVersion(user.getUserId(), projectId, targetVersion);
        ProjectVersionEntity versionEntity = new ProjectVersionEntity();
        versionEntity.setId(versionDetail.id());
        versionEntity.setProjectId(project.getId());
        versionEntity.setVersionNumber(versionDetail.versionNumber());
        versionEntity.setRawClientRequest(versionDetail.rawClientRequest());
        versionEntity.setProjectType(versionDetail.projectType());
        versionEntity.setResolvedProjectType(versionDetail.resolvedProjectType());
        versionEntity.setChangeSummary(versionDetail.changeSummary());
        versionEntity.setCreatedAt(versionDetail.createdAt());
        versionEntity.setAnalysisPayloadJson(getSerializedJson(user.getUserId(), projectId, targetVersion));

        byte[] bytes = exportService.exportPdf(project, versionEntity);
        String filename = exportService.buildSafeFilename(project.getTitle(), versionDetail.versionNumber(), "pdf");

        return ResponseEntity.ok()
            .contentType(MediaType.APPLICATION_PDF)
            .header(
                HttpHeaders.CONTENT_DISPOSITION,
                ContentDisposition.attachment().filename(filename, StandardCharsets.UTF_8).build().toString()
            )
            .header(HttpHeaders.CACHE_CONTROL, "no-store")
            .body(bytes);
    }

    @GetMapping("/docx")
    public ResponseEntity<byte[]> exportDocx(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID projectId,
        @RequestParam(required = false) Integer version
    ) {
        ProjectEntity project = workspaceService.requireOwnedProject(user.getUserId(), projectId);
        int targetVersion = version != null ? version : project.getCurrentVersionNumber();
        var versionDetail = workspaceService.getVersion(user.getUserId(), projectId, targetVersion);
        ProjectVersionEntity versionEntity = new ProjectVersionEntity();
        versionEntity.setId(versionDetail.id());
        versionEntity.setProjectId(project.getId());
        versionEntity.setVersionNumber(versionDetail.versionNumber());
        versionEntity.setRawClientRequest(versionDetail.rawClientRequest());
        versionEntity.setProjectType(versionDetail.projectType());
        versionEntity.setResolvedProjectType(versionDetail.resolvedProjectType());
        versionEntity.setChangeSummary(versionDetail.changeSummary());
        versionEntity.setCreatedAt(versionDetail.createdAt());
        versionEntity.setAnalysisPayloadJson(getSerializedJson(user.getUserId(), projectId, targetVersion));

        byte[] bytes = exportService.exportDocx(project, versionEntity);
        String filename = exportService.buildSafeFilename(project.getTitle(), versionDetail.versionNumber(), "docx");

        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.wordprocessingml.document"))
            .header(
                HttpHeaders.CONTENT_DISPOSITION,
                ContentDisposition.attachment().filename(filename, StandardCharsets.UTF_8).build().toString()
            )
            .header(HttpHeaders.CACHE_CONTROL, "no-store")
            .body(bytes);
    }

    private String getSerializedJson(UUID userId, UUID projectId, int versionNumber) {
        // Re-fetch payload cleanly through serialization helper inside DocumentExportService-backed ProjectVersionDetail
        var detail = workspaceService.getVersion(userId, projectId, versionNumber);
        return serializeBack(detail.payload());
    }

    @org.springframework.beans.factory.annotation.Autowired
    private com.briefready.backend.service.PayloadSerializationService payloadSerializationService;

    private String serializeBack(com.briefready.backend.dto.WorkspaceDtos.ProjectVersionPayload payload) {
        return payloadSerializationService.serialize(payload);
    }
}
