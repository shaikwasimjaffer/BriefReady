package com.briefready.backend.service;

import com.briefready.backend.dto.AuthDtos.DemoConfigResponse;
import com.briefready.backend.dto.AuthDtos.LoginRequest;
import com.briefready.backend.dto.AuthDtos.RegisterRequest;
import com.briefready.backend.dto.AuthDtos.UserSummaryDto;
import com.briefready.backend.entity.UserEntity;
import com.briefready.backend.exception.AiAnalysisException;
import com.briefready.backend.repository.UserRepository;
import com.briefready.backend.security.BriefReadyUserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Locale;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final DemoWorkspaceSeeder demoWorkspaceSeeder;
    private final SecurityContextRepository securityContextRepository = new HttpSessionSecurityContextRepository();

    private final boolean demoEnabled;
    private final String demoEmail;
    private final String demoPassword;
    private final String demoName;

    public AuthService(
        UserRepository userRepository,
        PasswordEncoder passwordEncoder,
        AuthenticationManager authenticationManager,
        DemoWorkspaceSeeder demoWorkspaceSeeder,
        @Value("${app.demo.enabled:true}") boolean demoEnabled,
        @Value("${app.demo.email:judge.demo@briefready.app}") String demoEmail,
        @Value("${app.demo.password:BriefReadyDemo!2026}") String demoPassword,
        @Value("${app.demo.name:Judge Demo Reviewer}") String demoName
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.demoWorkspaceSeeder = demoWorkspaceSeeder;
        this.demoEnabled = demoEnabled;
        this.demoEmail = demoEmail.trim().toLowerCase(Locale.ROOT);
        this.demoPassword = demoPassword;
        this.demoName = demoName.trim();
    }

    @Transactional
    public UserSummaryDto register(
        RegisterRequest request,
        HttpServletRequest httpRequest,
        HttpServletResponse httpResponse
    ) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new AiAnalysisException(HttpStatus.CONFLICT, "An account with this email already exists.");
        }

        UserEntity user = new UserEntity();
        user.setEmail(normalizedEmail);
        user.setName(request.name().trim());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setDemo(false);
        user.setRole("USER");
        user = userRepository.save(user);

        authenticateSession(user.getEmail(), request.password(), httpRequest, httpResponse);
        return toSummary(user);
    }

    public UserSummaryDto login(
        LoginRequest request,
        HttpServletRequest httpRequest,
        HttpServletResponse httpResponse
    ) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        try {
            Authentication auth = authenticateSession(email, request.password(), httpRequest, httpResponse);
            BriefReadyUserPrincipal principal = (BriefReadyUserPrincipal) auth.getPrincipal();
            return new UserSummaryDto(
                principal.getUserId(),
                principal.getEmail(),
                principal.getName(),
                principal.isDemo(),
                principal.getRole()
            );
        } catch (AuthenticationException ex) {
            throw new AiAnalysisException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
        }
    }

    @Transactional
    public UserSummaryDto demoLogin(HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        if (!demoEnabled) {
            throw new AiAnalysisException(HttpStatus.FORBIDDEN, "The Judge Demo account is currently disabled.");
        }
        UserEntity demoUser = demoWorkspaceSeeder.ensureDemoAccountSeeded(false);
        BriefReadyUserPrincipal principal = new BriefReadyUserPrincipal(demoUser);
        Authentication auth = UsernamePasswordAuthenticationToken.authenticated(
            principal,
            null,
            principal.getAuthorities()
        );
        persistSecurityContext(auth, httpRequest, httpResponse);
        return toSummary(demoUser);
    }

    @Transactional
    public UserSummaryDto resetDemoWorkspace(BriefReadyUserPrincipal currentUser) {
        if (!demoEnabled || currentUser == null || !currentUser.isDemo()) {
            throw new AiAnalysisException(HttpStatus.FORBIDDEN, "Only an active Judge Demo session can reset demo data.");
        }
        UserEntity demoUser = demoWorkspaceSeeder.ensureDemoAccountSeeded(true);
        return toSummary(demoUser);
    }

    public DemoConfigResponse getDemoConfig() {
        if (!demoEnabled) {
            return new DemoConfigResponse(false, null, null, null, null);
        }
        return new DemoConfigResponse(
            true,
            demoEmail,
            demoPassword,
            demoName,
            "Restricted non-admin evaluation sandbox seeded with sample projects and reviews."
        );
    }

    public Optional<UserSummaryDto> currentUser(Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof BriefReadyUserPrincipal principal)) {
            return Optional.empty();
        }
        return Optional.of(new UserSummaryDto(
            principal.getUserId(),
            principal.getEmail(),
            principal.getName(),
            principal.isDemo(),
            principal.getRole()
        ));
    }

    public UserSummaryDto toSummary(UserEntity user) {
        return new UserSummaryDto(
            user.getId(),
            user.getEmail(),
            user.getName(),
            user.isDemo(),
            user.getRole()
        );
    }

    private Authentication authenticateSession(
        String email,
        String rawPassword,
        HttpServletRequest request,
        HttpServletResponse response
    ) {
        Authentication token = UsernamePasswordAuthenticationToken.unauthenticated(email, rawPassword);
        Authentication auth = authenticationManager.authenticate(token);
        persistSecurityContext(auth, request, response);
        return auth;
    }

    private void persistSecurityContext(
        Authentication auth,
        HttpServletRequest request,
        HttpServletResponse response
    ) {
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);
        securityContextRepository.saveContext(context, request, response);
    }
}
