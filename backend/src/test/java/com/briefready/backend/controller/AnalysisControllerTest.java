package com.briefready.backend.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.briefready.backend.config.SecurityConfig;
import com.briefready.backend.domain.DeliverableItem;
import com.briefready.backend.domain.EditableBrief;
import com.briefready.backend.domain.ProjectType;
import com.briefready.backend.dto.AnalysisResponse;
import com.briefready.backend.dto.RequirementCounts;
import com.briefready.backend.exception.AiAnalysisException;
import com.briefready.backend.security.ClientIpResolver;
import com.briefready.backend.service.AnalysisTrafficGuard;
import com.briefready.backend.service.RequirementAnalysisService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(AnalysisController.class)
@Import({AnalysisTrafficGuard.class, ClientIpResolver.class, SecurityConfig.class})
class AnalysisControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private RequirementAnalysisService analysisService;

    @Test
    void returnsAnalysisResponseForValidRequest() throws Exception {
        AnalysisResponse mockResponse = new AnalysisResponse(
            "Build a booking website.",
            ProjectType.AUTO_DETECT,
            "Website / Web Application",
            "HIGH",
            "Explicitly mentions website.",
            "Booking website.",
            List.of(),
            new RequirementCounts(0, 0, 0, 0, 0, 0),
            List.of(),
            List.of(),
            List.of(),
            new EditableBrief(
                "Booking website.",
                "Launch online booking.",
                "Patients",
                List.of("To be confirmed."),
                List.of("None identified."),
                List.of("None identified."),
                List.of("To be confirmed."),
                List.of("To be confirmed."),
                List.of("To be confirmed."),
                List.of("To be confirmed."),
                List.of("To be confirmed."),
                List.of("No open clarification questions."),
                List.of("To be confirmed."),
                "To be confirmed.",
                List.of("None identified."),
                "To be confirmed."
            ),
            List.of(new DeliverableItem("del-1", "Booking Website", "To be confirmed.", "Derived", "To be confirmed", null, false)),
            "Human review required."
        );
        when(analysisService.analyze(any())).thenReturn(mockResponse);

        mockMvc.perform(post("/api/analysis")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "rawText": "Build a booking website.",
                      "projectType": "AUTO_DETECT"
                    }
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.originalRequest").value("Build a booking website."))
            .andExpect(jsonPath("$.resolvedProjectType").value("Website / Web Application"));
    }

    @Test
    void rejectsBlankRequestWith400() throws Exception {
        mockMvc.perform(post("/api/analysis")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "rawText": "   ",
                      "projectType": "AUTO_DETECT"
                    }
                    """))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400))
            .andExpect(jsonPath("$.fieldErrors[0].field").value("rawText"));
    }

    @Test
    void rejectsOversizedRequestWith400() throws Exception {
        String oversized = "a".repeat(10_005);
        mockMvc.perform(post("/api/analysis")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"rawText\":\"" + oversized + "\",\"projectType\":\"AUTO_DETECT\"}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400))
            .andExpect(jsonPath("$.fieldErrors[0].field").value("rawText"));
    }

    @Test
    void rejectsMalformedJsonAndInvalidEnumWith400() throws Exception {
        mockMvc.perform(post("/api/analysis")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"rawText\":\"Build website.\",\"projectType\":\"DESKTOP_APP\"}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400));

        mockMvc.perform(post("/api/analysis")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{broken-json"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void mapsProviderTimeoutTo504WithoutExposingSecrets() throws Exception {
        when(analysisService.analyze(any()))
            .thenThrow(new AiAnalysisException(HttpStatus.GATEWAY_TIMEOUT, "The AI provider timed out while analyzing the request."));

        mockMvc.perform(post("/api/analysis")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "rawText": "Build a mobile app.",
                      "projectType": "MOBILE_APP"
                    }
                    """))
            .andExpect(status().isGatewayTimeout())
            .andExpect(jsonPath("$.status").value(504))
            .andExpect(jsonPath("$.message").value("The AI provider timed out while analyzing the request."));
    }
}
