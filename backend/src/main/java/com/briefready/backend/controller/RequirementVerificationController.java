package com.briefready.backend.controller;

import com.briefready.backend.dto.RequirementVerificationRequest;
import com.briefready.backend.dto.RequirementVerificationResponse;
import com.briefready.backend.service.SourceIntegrityGateService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Stateless REST controller exposing deterministic Source Integrity Gate verification.
 */
@RestController
@RequestMapping("/api/requirements")
public class RequirementVerificationController {

    private final SourceIntegrityGateService sourceIntegrityGateService;

    public RequirementVerificationController(SourceIntegrityGateService sourceIntegrityGateService) {
        this.sourceIntegrityGateService = sourceIntegrityGateService;
    }

    @PostMapping("/verify")
    public ResponseEntity<RequirementVerificationResponse> verifyRequirements(
        @Valid @RequestBody RequirementVerificationRequest request
    ) {
        RequirementVerificationResponse response = sourceIntegrityGateService.verifyAll(
            request.projectRequest(),
            request.requirements()
        );
        return ResponseEntity.ok(response);
    }
}
