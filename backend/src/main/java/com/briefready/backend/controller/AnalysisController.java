package com.briefready.backend.controller;

import com.briefready.backend.dto.AnalysisRequest;
import com.briefready.backend.dto.AnalysisResponse;
import com.briefready.backend.service.AnalysisTrafficGuard;
import com.briefready.backend.service.RequirementAnalysisService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoint orchestrating full AI-assisted, evidence-grounded requirement analysis.
 */
@RestController
@RequestMapping("/api/analysis")
public class AnalysisController {

    private final RequirementAnalysisService analysisService;
    private final AnalysisTrafficGuard trafficGuard;

    public AnalysisController(
        RequirementAnalysisService analysisService,
        AnalysisTrafficGuard trafficGuard
    ) {
        this.analysisService = analysisService;
        this.trafficGuard = trafficGuard;
    }

    @PostMapping
    public AnalysisResponse analyze(
        @Valid @RequestBody AnalysisRequest request,
        HttpServletRequest httpRequest
    ) throws Exception {
        String clientIp = extractClientIp(httpRequest);
        try (AutoCloseable ignored = trafficGuard.acquire(clientIp)) {
            return analysisService.analyze(request);
        }
    }

    private String extractClientIp(HttpServletRequest request) {
        if (request == null) {
            return "unknown";
        }
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            int comma = forwarded.indexOf(',');
            return (comma >= 0 ? forwarded.substring(0, comma) : forwarded).trim();
        }
        return request.getRemoteAddr();
    }
}
