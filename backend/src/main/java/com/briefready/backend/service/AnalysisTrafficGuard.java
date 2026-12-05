package com.briefready.backend.service;

import com.briefready.backend.exception.AiAnalysisException;
import java.time.Clock;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Lightweight, per-instance in-memory traffic guard protecting the external AI analysis endpoint
 * against bursts and runaway concurrency without adding database or distributed Redis infrastructure.
 * Note: Limits are enforced per running application instance, not across clustered replicas.
 */
@Component
public class AnalysisTrafficGuard {

    private static final long WINDOW_MILLIS = 60_000L;

    private final int maxRequestsPerMinute;
    private final Semaphore concurrencySemaphore;
    private final Clock clock;
    private final Map<String, Deque<Long>> requestTimestampsByClient = new ConcurrentHashMap<>();

    @Autowired
    public AnalysisTrafficGuard(
        @Value("${app.analysis.rate-limit-per-minute:20}") int maxRequestsPerMinute,
        @Value("${app.analysis.max-concurrent-requests:4}") int maxConcurrentRequests
    ) {
        this(maxRequestsPerMinute, maxConcurrentRequests, Clock.systemUTC());
    }

    AnalysisTrafficGuard(int maxRequestsPerMinute, int maxConcurrentRequests, Clock clock) {
        this.maxRequestsPerMinute = Math.max(1, maxRequestsPerMinute);
        this.concurrencySemaphore = new Semaphore(Math.max(1, maxConcurrentRequests));
        this.clock = clock;
    }

    public AutoCloseable acquire(String clientKey) {
        enforceRateLimit(clientKey);
        if (!concurrencySemaphore.tryAcquire()) {
            throw new AiAnalysisException(
                HttpStatus.TOO_MANY_REQUESTS,
                "The analysis service is currently handling the maximum number of concurrent requests. Please try again in a few seconds."
            );
        }
        return concurrencySemaphore::release;
    }

    private void enforceRateLimit(String clientKey) {
        String key = (clientKey == null || clientKey.isBlank()) ? "anonymous" : clientKey.trim();
        long now = clock.millis();
        Deque<Long> timestamps = requestTimestampsByClient.computeIfAbsent(key, ignored -> new ArrayDeque<>());
        synchronized (timestamps) {
            long cutoff = now - WINDOW_MILLIS;
            while (!timestamps.isEmpty() && timestamps.peekFirst() < cutoff) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= maxRequestsPerMinute) {
                throw new AiAnalysisException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Too many analysis requests from this client. Please wait a minute before trying again."
                );
            }
            timestamps.addLast(now);
        }
    }
}
