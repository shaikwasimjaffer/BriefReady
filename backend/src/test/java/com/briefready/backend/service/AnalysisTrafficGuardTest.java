package com.briefready.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.briefready.backend.exception.AiAnalysisException;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicLong;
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

    @Test
    void enforcesAuthRateLimitsAndEvictsExpiredClientsWhenBoundedLimitReached() throws Exception {
        AtomicLong nowMillis = new AtomicLong(Instant.parse("2026-12-12T10:00:00Z").toEpochMilli());
        Clock mutableClock = new Clock() {
            @Override
            public ZoneOffset getZone() {
                return ZoneOffset.UTC;
            }

            @Override
            public Clock withZone(java.time.ZoneId zone) {
                return this;
            }

            @Override
            public Instant instant() {
                return Instant.ofEpochMilli(nowMillis.get());
            }
        };

        AnalysisTrafficGuard guard = new AnalysisTrafficGuard(5, 10, 2, mutableClock);
        guard.checkAuthRateLimit("10.1.1.1");
        guard.checkAuthRateLimit("10.1.1.1");
        AiAnalysisException loginLimited = assertThrows(
            AiAnalysisException.class,
            () -> guard.checkAuthRateLimit("10.1.1.1")
        );
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, loginLimited.status());

        for (int i = 0; i < 10_005; i++) {
            try (AutoCloseable ignored = guard.acquire("192.168." + (i / 250) + "." + (i % 250))) {
                // populate bucket keys cleanly
            }
        }
        nowMillis.addAndGet(120_000L);
        try (AutoCloseable ignored = guard.acquire("203.0.113.10")) {
            assertTrue(guard.trackedAnalysisClients() < 100, "Expired client IP tracking buckets must be evicted.");
        }
    }
}
