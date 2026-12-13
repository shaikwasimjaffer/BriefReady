package com.briefready.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.briefready.backend.exception.AiAnalysisException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class HttpPmProviderClientTest {

    private final HttpPmProviderClient client = new HttpPmProviderClient();

    @Test
    void rejectsUnsafeOrNonHttpsJiraSiteUrls() {
        AiAnalysisException httpEx = assertThrows(
            AiAnalysisException.class,
            () -> client.validateSafeSiteUrl("http://acme.atlassian.net")
        );
        assertEquals(HttpStatus.BAD_REQUEST, httpEx.status());

        AiAnalysisException localhostEx = assertThrows(
            AiAnalysisException.class,
            () -> client.validateSafeSiteUrl("https://localhost:8443")
        );
        assertEquals(HttpStatus.BAD_REQUEST, localhostEx.status());

        AiAnalysisException metadataEx = assertThrows(
            AiAnalysisException.class,
            () -> client.validateSafeSiteUrl("https://169.254.169.254")
        );
        assertEquals(HttpStatus.BAD_REQUEST, metadataEx.status());

        AiAnalysisException rfc1918Ex = assertThrows(
            AiAnalysisException.class,
            () -> client.validateSafeSiteUrl("https://10.0.0.5")
        );
        assertEquals(HttpStatus.BAD_REQUEST, rfc1918Ex.status());

        AiAnalysisException ipv6LoopEx = assertThrows(
            AiAnalysisException.class,
            () -> client.validateSafeSiteUrl("https://[::1]:8443")
        );
        assertEquals(HttpStatus.BAD_REQUEST, ipv6LoopEx.status());

        AiAnalysisException ipv6UlaEx = assertThrows(
            AiAnalysisException.class,
            () -> client.validateSafeSiteUrl("https://[fd00::1]/rest")
        );
        assertEquals(HttpStatus.BAD_REQUEST, ipv6UlaEx.status());

        String normalized = client.validateSafeSiteUrl("https://team.atlassian.net///");
        assertTrue(normalized.equals("https://team.atlassian.net"));
    }
}
