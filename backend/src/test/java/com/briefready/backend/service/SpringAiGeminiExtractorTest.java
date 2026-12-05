package com.briefready.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;

import com.briefready.backend.domain.ProjectType;
import com.briefready.backend.exception.AiAnalysisException;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;

class SpringAiGeminiExtractorTest {

    @Test
    @SuppressWarnings("unchecked")
    void throws503WithoutLeakingSecretsWhenApiKeyIsMissing() {
        ObjectProvider<ChatClient.Builder> provider = mock(ObjectProvider.class);
        SpringAiGeminiExtractor extractor = new SpringAiGeminiExtractor(provider, "UNSET", 45);

        AiAnalysisException ex = assertThrows(
            AiAnalysisException.class,
            () -> extractor.extract("Build a clinic website.", ProjectType.AUTO_DETECT)
        );

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, ex.status());
        assertFalse(ex.getMessage().contains("UNSET"));
    }
}
