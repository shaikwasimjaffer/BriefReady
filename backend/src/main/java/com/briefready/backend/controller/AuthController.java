package com.briefready.backend.controller;

import com.briefready.backend.dto.AuthDtos.AuthMeResponse;
import com.briefready.backend.dto.AuthDtos.DemoConfigResponse;
import com.briefready.backend.dto.AuthDtos.LoginRequest;
import com.briefready.backend.dto.AuthDtos.RegisterRequest;
import com.briefready.backend.dto.AuthDtos.UserSummaryDto;
import com.briefready.backend.security.BriefReadyUserPrincipal;
import com.briefready.backend.security.ClientIpResolver;
import com.briefready.backend.service.AnalysisTrafficGuard;
import com.briefready.backend.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final AnalysisTrafficGuard trafficGuard;
    private final ClientIpResolver clientIpResolver;

    public AuthController(
        AuthService authService,
        AnalysisTrafficGuard trafficGuard,
        ClientIpResolver clientIpResolver
    ) {
        this.authService = authService;
        this.trafficGuard = trafficGuard;
        this.clientIpResolver = clientIpResolver;
    }

    @GetMapping("/csrf")
    public Map<String, String> csrf(CsrfToken token) {
        return Map.of("headerName", token.getHeaderName(), "token", token.getToken());
    }

    @GetMapping("/me")
    public AuthMeResponse me(Authentication authentication, CsrfToken ignored) {
        return authService.currentUser(authentication)
            .map(user -> new AuthMeResponse(true, user))
            .orElseGet(() -> new AuthMeResponse(false, null));
    }

    @GetMapping("/demo-config")
    public DemoConfigResponse demoConfig() {
        return authService.getDemoConfig();
    }

    @PostMapping("/register")
    public ResponseEntity<AuthMeResponse> register(
        @Valid @RequestBody RegisterRequest request,
        HttpServletRequest httpRequest,
        HttpServletResponse httpResponse
    ) {
        trafficGuard.checkAuthRateLimit(clientIpResolver.resolve(httpRequest));
        UserSummaryDto user = authService.register(request, httpRequest, httpResponse);
        return ResponseEntity.status(HttpStatus.CREATED).body(new AuthMeResponse(true, user));
    }

    @PostMapping("/login")
    public AuthMeResponse login(
        @Valid @RequestBody LoginRequest request,
        HttpServletRequest httpRequest,
        HttpServletResponse httpResponse
    ) {
        trafficGuard.checkAuthRateLimit(clientIpResolver.resolve(httpRequest));
        UserSummaryDto user = authService.login(request, httpRequest, httpResponse);
        return new AuthMeResponse(true, user);
    }

    @PostMapping("/demo-login")
    public AuthMeResponse demoLogin(
        HttpServletRequest httpRequest,
        HttpServletResponse httpResponse
    ) {
        trafficGuard.checkAuthRateLimit(clientIpResolver.resolve(httpRequest));
        UserSummaryDto user = authService.demoLogin(httpRequest, httpResponse);
        return new AuthMeResponse(true, user);
    }

    @PostMapping("/demo-reset")
    public Map<String, Object> resetDemo(
        @AuthenticationPrincipal BriefReadyUserPrincipal currentUser
    ) {
        UserSummaryDto user = authService.resetDemoWorkspace(currentUser);
        return Map.of("reset", true, "user", user);
    }

    @PostMapping("/logout")
    public Map<String, Boolean> logout(HttpServletRequest httpRequest) {
        HttpSession session = httpRequest.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        SecurityContextHolder.clearContext();
        return Map.of("authenticated", false);
    }
}
