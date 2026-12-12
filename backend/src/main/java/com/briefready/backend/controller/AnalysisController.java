package com.briefready.backend.controller;

import com.briefready.backend.dto.AnalysisRequest;
import com.briefready.backend.dto.AnalysisResponse;
import com.briefready.backend.security.ClientIpResolver;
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
    private final ClientIpResolver clientIpResolver;

    public AnalysisController(
        RequirementAnalysisService analysisService,
        AnalysisTrafficGuard trafficGuard,
        ClientIpResolver clientIpResolver
    ) {
        this.analysisService = analysisService;
        this.trafficGuard = trafficGuard;
        this.clientIpResolver = clientIpResolver;
    }

    @PostMapping
    public AnalysisResponse analyze(
        @Valid @RequestBody AnalysisRequest request,
        HttpServletRequest httpRequest
    ) throws Exception {
        String clientIp = clientIpResolver.resolve(httpRequest);
        try (AutoCloseable ignored = trafficGuard.acquire(clientIp)) {
            return analysisService.analyze(request);
        }
    }
}
