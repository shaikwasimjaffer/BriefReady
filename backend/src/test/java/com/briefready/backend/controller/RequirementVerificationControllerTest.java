package com.briefready.backend.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.briefready.backend.HealthController;
import com.briefready.backend.config.SecurityConfig;
import com.briefready.backend.exception.GlobalExceptionHandler;
import com.briefready.backend.service.SourceIntegrityGateService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = {RequirementVerificationController.class, HealthController.class})
@Import({SourceIntegrityGateService.class, GlobalExceptionHandler.class, SecurityConfig.class})
class RequirementVerificationControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void preservesHealthEndpoint() throws Exception {
        mockMvc.perform(get("/api/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("UP"))
            .andExpect(jsonPath("$.service").value("BriefReady API"));
    }

    @Test
    void verifiesValidRequestAndClassifications() throws Exception {
        String payload = """
            {
              "projectRequest": {
                "rawText": "Build a modern website quickly."
              },
              "requirements": [
                {
                  "requirement": "Website deliverable",
                  "classification": "CONFIRMED",
                  "sourceQuote": "website",
                  "sourceStart": 15,
                  "sourceEnd": 22,
                  "reason": "Explicitly stated"
                },
                {
                  "requirement": "Visual style",
                  "classification": "UNCLEAR",
                  "sourceQuote": "modern",
                  "reason": "Subjective design adjective"
                },
                {
                  "requirement": "Required pages",
                  "classification": "MISSING",
                  "reason": "No pages specified"
                }
              ]
            }
            """;

        mockMvc.perform(post("/api/requirements/verify")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.originalRequest").value("Build a modern website quickly."))
            .andExpect(jsonPath("$.verifiedCount").value(2))
            .andExpect(jsonPath("$.unverifiedCount").value(0))
            .andExpect(jsonPath("$.verifiedRequirements[0].sourceEvidence.verificationStatus").value("VERIFIED"))
            .andExpect(jsonPath("$.verifiedRequirements[1].sourceEvidence.sourceStart").value(8))
            .andExpect(jsonPath("$.verifiedRequirements[1].sourceEvidence.sourceEnd").value(14))
            .andExpect(jsonPath("$.verifiedRequirements[2].sourceEvidence.verificationStatus").value("NOT_APPLICABLE"));
    }

    @Test
    void rejectsBlankOriginalProjectRequest() throws Exception {
        String payload = """
            {
              "projectRequest": {
                "rawText": "   "
              },
              "requirements": []
            }
            """;

        mockMvc.perform(post("/api/requirements/verify")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400))
            .andExpect(jsonPath("$.message").value("Request validation failed."))
            .andExpect(jsonPath("$.fieldErrors[0].field").value("projectRequest.rawText"));
    }

    @Test
    void rejectsOversizedOriginalProjectRequest() throws Exception {
        String oversized = "x".repeat(10_001);
        String payload = """
            {
              "projectRequest": {
                "rawText": "%s"
              },
              "requirements": []
            }
            """.formatted(oversized);

        mockMvc.perform(post("/api/requirements/verify")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400))
            .andExpect(jsonPath("$.fieldErrors[0].field").value("projectRequest.rawText"));
    }

    @Test
    void rejectsInvalidClassificationValue() throws Exception {
        String payload = """
            {
              "projectRequest": {
                "rawText": "Build a modern website quickly."
              },
              "requirements": [
                {
                  "requirement": "Website deliverable",
                  "classification": "ASSUMED",
                  "sourceQuote": "website"
                }
              ]
            }
            """;

        mockMvc.perform(post("/api/requirements/verify")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400))
            .andExpect(jsonPath("$.message").exists());
    }
}
