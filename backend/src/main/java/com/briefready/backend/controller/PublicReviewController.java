package com.briefready.backend.controller;

import com.briefready.backend.dto.CollaborationDtos.PublicReviewSnapshotResponse;
import com.briefready.backend.dto.CollaborationDtos.QuestionAnswerRequest;
import com.briefready.backend.dto.CollaborationDtos.RequirementDecisionRequest;
import com.briefready.backend.dto.CollaborationDtos.ReviewCommentRequest;
import com.briefready.backend.security.ClientIpResolver;
import com.briefready.backend.service.AnalysisTrafficGuard;
import com.briefready.backend.service.ClientCollaborationService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Unauthenticated, token-scoped client review endpoints. Only high-entropy secret share
 * tokens resolve to a review snapshot, with Referrer-Policy: no-referrer enforced by SecurityConfig.
 */
@RestController
@RequestMapping("/api/public/reviews")
public class PublicReviewController {

    private final ClientCollaborationService collaborationService;
    private final AnalysisTrafficGuard trafficGuard;
    private final ClientIpResolver clientIpResolver;

    public PublicReviewController(
        ClientCollaborationService collaborationService,
        AnalysisTrafficGuard trafficGuard,
        ClientIpResolver clientIpResolver
    ) {
        this.collaborationService = collaborationService;
        this.trafficGuard = trafficGuard;
        this.clientIpResolver = clientIpResolver;
    }

    @GetMapping("/{token}")
    public PublicReviewSnapshotResponse view(@PathVariable String token, HttpServletRequest request) {
        trafficGuard.checkPublicReviewRateLimit(clientIpResolver.resolve(request));
        return collaborationService.getPublicReview(token);
    }

    @PostMapping("/{token}/decisions")
    public PublicReviewSnapshotResponse submitDecision(
        @PathVariable String token,
        @Valid @RequestBody RequirementDecisionRequest decision,
        HttpServletRequest request
    ) {
        trafficGuard.checkPublicReviewRateLimit(clientIpResolver.resolve(request));
        return collaborationService.submitRequirementDecision(token, decision);
    }

    @PostMapping("/{token}/answers")
    public PublicReviewSnapshotResponse submitAnswer(
        @PathVariable String token,
        @Valid @RequestBody QuestionAnswerRequest answer,
        HttpServletRequest request
    ) {
        trafficGuard.checkPublicReviewRateLimit(clientIpResolver.resolve(request));
        return collaborationService.submitQuestionAnswer(token, answer);
    }

    @PostMapping("/{token}/comments")
    public PublicReviewSnapshotResponse submitComment(
        @PathVariable String token,
        @Valid @RequestBody ReviewCommentRequest comment,
        HttpServletRequest request
    ) {
        trafficGuard.checkPublicReviewRateLimit(clientIpResolver.resolve(request));
        return collaborationService.submitClientComment(token, comment);
    }
}
