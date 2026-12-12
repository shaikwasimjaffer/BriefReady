package com.briefready.backend.controller;

import com.briefready.backend.dto.IntegrationDtos.ConnectionTestResponse;
import com.briefready.backend.dto.IntegrationDtos.CreateIntegrationRequest;
import com.briefready.backend.dto.IntegrationDtos.ExportIssuesRequest;
import com.briefready.backend.dto.IntegrationDtos.ExportIssuesResponse;
import com.briefready.backend.dto.IntegrationDtos.ExternalIssueMappingDto;
import com.briefready.backend.dto.IntegrationDtos.IntegrationConnectionDto;
import com.briefready.backend.dto.IntegrationDtos.IntegrationTargetDto;
import com.briefready.backend.security.BriefReadyUserPrincipal;
import com.briefready.backend.service.IntegrationService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class IntegrationController {

    private final IntegrationService integrationService;

    public IntegrationController(IntegrationService integrationService) {
        this.integrationService = integrationService;
    }

    @GetMapping("/integrations")
    public List<IntegrationConnectionDto> list(@AuthenticationPrincipal BriefReadyUserPrincipal user) {
        return integrationService.listConnections(user.getUserId());
    }

    @PostMapping("/integrations")
    public ResponseEntity<IntegrationConnectionDto> create(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @Valid @RequestBody CreateIntegrationRequest request
    ) {
        IntegrationConnectionDto created = integrationService.createConnection(user.getUserId(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @DeleteMapping("/integrations/{connectionId}")
    public Map<String, Object> delete(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID connectionId
    ) {
        integrationService.deleteConnection(user.getUserId(), connectionId);
        return Map.of("deleted", true, "connectionId", connectionId);
    }

    @PostMapping("/integrations/{connectionId}/test")
    public ConnectionTestResponse test(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID connectionId
    ) {
        return integrationService.testConnection(user.getUserId(), connectionId);
    }

    @GetMapping("/integrations/{connectionId}/targets")
    public List<IntegrationTargetDto> targets(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID connectionId
    ) {
        return integrationService.listTargets(user.getUserId(), connectionId);
    }

    @GetMapping("/projects/{projectId}/integrations/mappings")
    public List<ExternalIssueMappingDto> mappings(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID projectId
    ) {
        return integrationService.listMappings(user.getUserId(), projectId);
    }

    @PostMapping("/projects/{projectId}/integrations/export")
    public ExportIssuesResponse exportIssues(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID projectId,
        @Valid @RequestBody ExportIssuesRequest request
    ) {
        return integrationService.exportConfirmedRequirements(user.getUserId(), projectId, request);
    }
}
