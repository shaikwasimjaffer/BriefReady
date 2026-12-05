package com.briefready.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.briefready.backend.exception.AiAnalysisException;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class AnalysisTrafficGuardTest {

    @Test
    void enforcesPerInstanceRateLimitAndConcurrencyLimitsCleanly() throws Exception {
        Clock fixedClock = Clock.fixed(Instant.parse("2026-12-05T10:00:00Z"), ZoneOffset.UTC);
        AnalysisTrafficGuard rateGuard = new AnalysisTrafficGuard(2, 5, fixedClock);

        try (AutoCloseable p1 = rateGuard.acquire("10.0.0.1")) {
            // 1st request allowed
        }
        try (AutoCloseable p2 = rateGuard.acquire("10.0.0.1")) {
            // 2nd request allowed
        }

        AiAnalysisException rateEx = assertThrows(
            AiAnalysisException.class,
            () -> rateGuard.acquire("10.0.0.1")
        );
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, rateEx.status());

        // Different client IP has independent window
        try (AutoCloseable otherClient = rateGuard.acquire("10.0.0.2")) {
            // Allowed
        }

        // Concurrency saturation rejects excess concurrent calls with 429
        AnalysisTrafficGuard concurrencyGuard = new AnalysisTrafficGuard(20, 1, fixedClock);
        try (AutoCloseable active = concurrencyGuard.acquire("10.0.0.3")) {
            AiAnalysisException busyEx = assertThrows(
                AiAnalysisException.class,
                () -> concurrencyGuard.acquire("10.0.0.4")
            );
            assertEquals(HttpStatus.TOO_MANY_REQUESTS, busyEx.status());
        }
    }
}
