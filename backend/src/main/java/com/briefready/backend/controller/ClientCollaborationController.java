package com.briefready.backend.controller;

import com.briefready.backend.dto.CollaborationDtos.ClientReviewSummaryDto;
import com.briefready.backend.dto.CollaborationDtos.CreateClientReviewRequest;
import com.briefready.backend.dto.CollaborationDtos.CreatedClientReviewResponse;
import com.briefready.backend.dto.CollaborationDtos.DeveloperReviewDashboardResponse;
import com.briefready.backend.dto.CollaborationDtos.DeveloperReviewDetailResponse;
import com.briefready.backend.dto.CollaborationDtos.ReviewCommentDto;
import com.briefready.backend.dto.CollaborationDtos.ReviewCommentRequest;
import com.briefready.backend.security.BriefReadyUserPrincipal;
import com.briefready.backend.service.ClientCollaborationService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reviews")
public class ClientCollaborationController {

    private final ClientCollaborationService collaborationService;

    public ClientCollaborationController(ClientCollaborationService collaborationService) {
        this.collaborationService = collaborationService;
    }

    @GetMapping("/dashboard")
    public DeveloperReviewDashboardResponse dashboard(@AuthenticationPrincipal BriefReadyUserPrincipal user) {
        return collaborationService.getDashboard(user.getUserId());
    }

    @GetMapping("/projects/{projectId}")
    public List<ClientReviewSummaryDto> listForProject(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID projectId
    ) {
        return collaborationService.listReviewsForProject(user.getUserId(), projectId);
    }

    @PostMapping("/projects/{projectId}")
    public ResponseEntity<CreatedClientReviewResponse> createReview(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID projectId,
        @Valid @RequestBody CreateClientReviewRequest request
    ) {
        CreatedClientReviewResponse created = collaborationService.createReviewLink(user.getUserId(), projectId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/{reviewId}")
    public DeveloperReviewDetailResponse detail(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID reviewId
    ) {
        return collaborationService.getDeveloperReviewDetail(user.getUserId(), reviewId);
    }

    @PostMapping("/{reviewId}/revoke")
    public ClientReviewSummaryDto revoke(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID reviewId
    ) {
        return collaborationService.revokeReview(user.getUserId(), reviewId);
    }

    @PostMapping("/{reviewId}/comments")
    public ReviewCommentDto addDeveloperComment(
        @AuthenticationPrincipal BriefReadyUserPrincipal user,
        @PathVariable UUID reviewId,
        @Valid @RequestBody ReviewCommentRequest request
    ) {
        return collaborationService.addDeveloperComment(user.getUserId(), user.getName(), reviewId, request);
    }
}
