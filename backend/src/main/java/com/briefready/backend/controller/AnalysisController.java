package com.briefready.backend.controller;

import com.briefready.backend.dto.AnalysisRequest;
import com.briefready.backend.dto.AnalysisResponse;
import com.briefready.backend.service.RequirementAnalysisService;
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

    public AnalysisController(RequirementAnalysisService analysisService) {
        this.analysisService = analysisService;
    }

    @PostMapping
    public AnalysisResponse analyze(@Valid @RequestBody AnalysisRequest request) {
        return analysisService.analyze(request);
    }
}
