package com.briefready.backend.service;

import com.briefready.backend.exception.AiAnalysisException;
import java.time.Clock;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Bounded, per-instance in-memory traffic guard protecting external AI analysis,
 * authentication, and public review endpoints against bursts and unbounded IP map growth.
 */
@Component
public class AnalysisTrafficGuard {

    private static final long WINDOW_MILLIS = 60_000L;
    private static final int MAX_TRACKED_CLIENTS = 10_000;

    private final int maxRequestsPerMinute;
    private final int maxLoginRequestsPerMinute;
    private final Semaphore concurrencySemaphore;
    private final Clock clock;
    private final Map<String, Deque<Long>> requestTimestampsByClient = new ConcurrentHashMap<>();
    private final Map<String, Deque<Long>> loginTimestampsByClient = new ConcurrentHashMap<>();

    @Autowired
    public AnalysisTrafficGuard(
        @Value("${app.analysis.rate-limit-per-minute:20}") int maxRequestsPerMinute,
        @Value("${app.analysis.max-concurrent-requests:4}") int maxConcurrentRequests,
        @Value("${app.security.login-rate-limit-per-minute:15}") int maxLoginRequestsPerMinute
    ) {
        this(maxRequestsPerMinute, maxConcurrentRequests, maxLoginRequestsPerMinute, Clock.systemUTC());
    }

    AnalysisTrafficGuard(int maxRequestsPerMinute, int maxConcurrentRequests, Clock clock) {
        this(maxRequestsPerMinute, maxConcurrentRequests, 15, clock);
    }

    AnalysisTrafficGuard(
        int maxRequestsPerMinute,
        int maxConcurrentRequests,
        int maxLoginRequestsPerMinute,
        Clock clock
    ) {
        this.maxRequestsPerMinute = Math.max(1, maxRequestsPerMinute);
        this.maxLoginRequestsPerMinute = Math.max(1, maxLoginRequestsPerMinute);
        this.concurrencySemaphore = new Semaphore(Math.max(1, maxConcurrentRequests));
        this.clock = clock;
    }

    public AutoCloseable acquire(String clientKey) {
        enforceWindowLimit(
            requestTimestampsByClient,
            clientKey,
            maxRequestsPerMinute,
            "Too many analysis requests from this client. Please wait a minute before trying again."
        );
        if (!concurrencySemaphore.tryAcquire()) {
            throw new AiAnalysisException(
                HttpStatus.TOO_MANY_REQUESTS,
                "The analysis service is currently handling the maximum number of concurrent requests. Please try again in a few seconds."
            );
        }
        return concurrencySemaphore::release;
    }

    public void checkAuthRateLimit(String clientKey) {
        enforceWindowLimit(
            loginTimestampsByClient,
            clientKey,
            maxLoginRequestsPerMinute,
            "Too many authentication attempts from this client. Please wait a minute before trying again."
        );
    }

    public void checkPublicReviewRateLimit(String clientKey) {
        enforceWindowLimit(
            requestTimestampsByClient,
            "pub:" + (clientKey == null ? "unknown" : clientKey),
            maxRequestsPerMinute * 3,
            "Too many public review requests. Please slow down and try again shortly."
        );
    }

    int trackedAnalysisClients() {
        return requestTimestampsByClient.size();
    }

    private void enforceWindowLimit(
        Map<String, Deque<Long>> buckets,
        String clientKey,
        int limit,
        String errorMessage
    ) {
        String key = (clientKey == null || clientKey.isBlank()) ? "anonymous" : clientKey.trim();
        long now = clock.millis();
        long cutoff = now - WINDOW_MILLIS;

        if (buckets.size() >= MAX_TRACKED_CLIENTS) {
            evictExpiredEntries(buckets, cutoff);
        }

        Deque<Long> timestamps = buckets.computeIfAbsent(key, ignored -> new ArrayDeque<>());
        synchronized (timestamps) {
            while (!timestamps.isEmpty() && timestamps.peekFirst() < cutoff) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= limit) {
                throw new AiAnalysisException(HttpStatus.TOO_MANY_REQUESTS, errorMessage);
            }
            timestamps.addLast(now);
        }
    }

    private void evictExpiredEntries(Map<String, Deque<Long>> buckets, long cutoff) {
        Iterator<Map.Entry<String, Deque<Long>>> it = buckets.entrySet().iterator();
        while (it.hasNext()) {
            Map.Entry<String, Deque<Long>> entry = it.next();
            Deque<Long> q = entry.getValue();
            synchronized (q) {
                while (!q.isEmpty() && q.peekFirst() < cutoff) {
                    q.pollFirst();
                }
                if (q.isEmpty()) {
                    it.remove();
                }
            }
        }
    }
}
