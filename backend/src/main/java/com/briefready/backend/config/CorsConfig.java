package com.briefready.backend.config;

import org.springframework.context.annotation.Configuration;

/**
 * Legacy marker kept for package stability; CORS policy is enforced globally inside SecurityConfig's
 * CorsConfigurationSource so preflight and credentialed session cookies operate consistently.
 */
@Configuration
public class CorsConfig {
}
