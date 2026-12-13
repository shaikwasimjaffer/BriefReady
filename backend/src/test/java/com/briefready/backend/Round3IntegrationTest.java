package com.briefready.backend;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.briefready.backend.domain.DeliverableItem;
import com.briefready.backend.domain.EditableBrief;
import com.briefready.backend.domain.ProjectType;
import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.domain.SemanticCategory;
import com.briefready.backend.domain.SourceEvidence;
import com.briefready.backend.domain.VerificationStatus;
import com.briefready.backend.dto.IntegrationDtos.ConnectionTestResponse;
import com.briefready.backend.dto.IntegrationDtos.IntegrationProvider;
import com.briefready.backend.dto.IntegrationDtos.IntegrationTargetDto;
import com.briefready.backend.dto.RequirementCounts;
import com.briefready.backend.dto.WorkspaceDtos.ProjectVersionPayload;
import com.briefready.backend.dto.WorkspaceDtos.RequirementStateItem;
import com.briefready.backend.repository.ClientReviewRepository;
import com.briefready.backend.repository.IntegrationConnectionRepository;
import com.briefready.backend.service.IntegrationCryptoService;
import com.briefready.backend.service.PmProviderClient;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.ByteArrayInputStream;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xwpf.extractor.XWPFWordExtractor;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
class Round3IntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private IntegrationConnectionRepository connectionRepository;

    @Autowired
    private ClientReviewRepository reviewRepository;

    @Autowired
    private IntegrationCryptoService cryptoService;

    @MockitoBean
    private PmProviderClient pmProviderClient;

    private final ObjectMapper mapper = new ObjectMapper().findAndRegisterModules();

    @Test
    void supportsFullRound3LifecycleAcrossWorkspacesCollaborationExportsAndIntegrations() throws Exception {
        // 1. Unauthenticated private workspace endpoint rejects cleanly with 401 JSON
        mockMvc.perform(get("/api/projects"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.status").value(401));

        // 2. Demo config and demo login work cleanly with cookie session
        mockMvc.perform(get("/api/auth/demo-config"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.enabled").value(true))
            .andExpect(jsonPath("$.email").value("judge.demo@briefready.app"));

        MvcResult demoLoginResult = mockMvc.perform(post("/api/auth/demo-login").with(csrf()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.authenticated").value(true))
            .andExpect(jsonPath("$.user.demo").value(true))
            .andReturn();
        MockHttpSession demoSession = (MockHttpSession) demoLoginResult.getRequest().getSession(false);
        assertNotNull(demoSession, "Expected HttpSession from in-memory Spring Security.");

        mockMvc.perform(get("/api/projects").session(demoSession))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$", hasSize(2)));

        // 3. Register two distinct accounts to verify cross-user ownership isolation
        String emailA = "dev-" + UUID.randomUUID() + "@briefready.test";
        String emailB = "other-" + UUID.randomUUID() + "@briefready.test";

        MvcResult regA = mockMvc.perform(post("/api/auth/register").with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "name", "Alice Architect",
                    "email", emailA,
                    "password", "StrongPass!2026"
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.user.email").value(emailA))
            .andReturn();
        MockHttpSession sessionA = (MockHttpSession) regA.getRequest().getSession(false);
        assertNotNull(sessionA);

        MvcResult regB = mockMvc.perform(post("/api/auth/register").with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "name", "Bob Intruder",
                    "email", emailB,
                    "password", "StrongPass!2026"
                ))))
            .andExpect(status().isCreated())
            .andReturn();
        MockHttpSession sessionB = (MockHttpSession) regB.getRequest().getSession(false);
        assertNotNull(sessionB);

        // 4. Create Project -> v1
        ProjectVersionPayload v1Payload = samplePayload("Online menu & booking website for Bright Dental", "Build online patient booking website.");
        MvcResult createdRes = mockMvc.perform(post("/api/projects").with(csrf()).session(sessionA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "title", "Bright Dental Portal",
                    "clientName", "Bright Dental Clinic",
                    "description", "Round 3 end-to-end integration test project",
                    "projectType", "WEBSITE_WEB_APP",
                    "changeSummary", "Initial v1 analysis",
                    "initialPayload", v1Payload
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.project.currentVersionNumber").value(1))
            .andReturn();

        UUID projectId = UUID.fromString(mapper.readTree(createdRes.getResponse().getContentAsString())
            .path("project").path("id").asText());

        // Cross-user isolation check: User B must be denied (404)
        mockMvc.perform(get("/api/projects/" + projectId).session(sessionB))
            .andExpect(status().isNotFound());

        // 5. Duplicate-save suppression when payload has not changed
        mockMvc.perform(post("/api/projects/" + projectId + "/versions").with(csrf()).session(sessionA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "payload", v1Payload,
                    "changeSummary", "Accidental repeated save click"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.duplicateSkipped").value(true))
            .andExpect(jsonPath("$.project.currentVersionNumber").value(1));

        // 6. Save updated version v2 -> immutable v1 stays preserved, compare & restore create v3
        ProjectVersionPayload v2Payload = samplePayload("Online menu & booking website for Bright Dental v2", "Build online patient booking website with email reminders.");
        mockMvc.perform(post("/api/projects/" + projectId + "/versions").with(csrf()).session(sessionA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "payload", v2Payload,
                    "changeSummary", "Updated overview and deliverables"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.duplicateSkipped").value(false))
            .andExpect(jsonPath("$.project.currentVersionNumber").value(2))
            .andExpect(jsonPath("$.versions", hasSize(2)));

        mockMvc.perform(get("/api/projects/" + projectId + "/versions/compare")
                .param("left", "1")
                .param("right", "2")
                .session(sessionA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.changedBriefFields", hasItem("Project Overview")));

        mockMvc.perform(post("/api/projects/" + projectId + "/versions/1/restore").with(csrf()).session(sessionA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.project.currentVersionNumber").value(3))
            .andExpect(jsonPath("$.currentVersion.changeSummary").value("Restored from version v1"))
            .andExpect(jsonPath("$.versions", hasSize(3)));

        // 7. Improvement 2: Create 256-bit client share link, verify hashed token storage, decisions, answers & comments
        MvcResult reviewCreated = mockMvc.perform(post("/api/reviews/projects/" + projectId).with(csrf()).session(sessionA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "label", "Client Signoff Round 1",
                    "expiresInDays", 14,
                    "allowComments", true,
                    "allowRequirementDecisions", true,
                    "allowQuestionAnswers", true,
                    "showInternalNotes", false
                ))))
            .andExpect(status().isCreated())
            .andReturn();

        JsonNode reviewJson = mapper.readTree(reviewCreated.getResponse().getContentAsString());
        UUID reviewId = UUID.fromString(reviewJson.path("review").path("id").asText());
        String rawToken = reviewJson.path("shareToken").asText();
        assertTrue(rawToken.length() >= 40);
        var storedReview = reviewRepository.findById(reviewId).orElseThrow();
        assertNotEquals(rawToken, storedReview.getTokenHash());

        // Public review access requires zero login and emits Referrer-Policy: no-referrer
        mockMvc.perform(get("/api/public/reviews/" + rawToken))
            .andExpect(status().isOk())
            .andExpect(header().string("Referrer-Policy", "no-referrer"))
            .andExpect(jsonPath("$.projectTitle").value("Bright Dental Portal"))
            .andExpect(jsonPath("$.requirements", hasSize(2)));

        // Client approves req-0, requests changes on req-1, answers question q-1, and adds comment
        mockMvc.perform(post("/api/public/reviews/" + rawToken + "/decisions")
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "requirementKey", "req-0",
                    "status", "APPROVED",
                    "decisionNote", "Approved for launch MVP.",
                    "actorName", "Dr. Bright"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.requirements[0].approvalStatus").value("APPROVED"));

        mockMvc.perform(post("/api/public/reviews/" + rawToken + "/answers")
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "questionId", "q-1",
                    "answerText", "Target launch is 15 January with evening slots.",
                    "responderName", "Dr. Bright"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.clarificationQuestions[0].answerText").value("Target launch is 15 January with evening slots."));

        mockMvc.perform(post("/api/public/reviews/" + rawToken + "/comments")
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "requirementKey", "req-0",
                    "authorName", "Dr. Bright",
                    "body", "Please include emergency phone contact near booking."
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.comments", hasSize(1)));

        // Verify original immutable rawClientRequest and server quote stayed untouched by client answers
        mockMvc.perform(get("/api/projects/" + projectId).session(sessionA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.currentVersion.rawClientRequest").value("Build online patient booking website."))
            .andExpect(jsonPath("$.project.approvedCount").value(1));

        // Developer review dashboard + developer reply + revocation
        mockMvc.perform(get("/api/reviews/dashboard").session(sessionA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalReviews").value(1))
            .andExpect(jsonPath("$.approvedCount").value(1))
            .andExpect(jsonPath("$.totalQuestionAnswers").value(1));

        mockMvc.perform(post("/api/reviews/" + reviewId + "/comments").with(csrf()).session(sessionA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "body", "Acknowledged, emergency contact banner noted."
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.authorType").value("DEVELOPER"));

        mockMvc.perform(post("/api/reviews/" + reviewId + "/revoke").with(csrf()).session(sessionA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.active").value(false));

        mockMvc.perform(get("/api/public/reviews/" + rawToken))
            .andExpect(status().isGone());

        // 8. Improvement 3: Valid PDF and DOCX exports directly readable by PDFBox and POI
        MvcResult pdfRes = mockMvc.perform(get("/api/projects/" + projectId + "/export/pdf").session(sessionA))
            .andExpect(status().isOk())
            .andExpect(header().string("Content-Type", containsString("application/pdf")))
            .andExpect(header().string("Content-Disposition", containsString("BriefReady_Bright_Dental_Portal_v3.pdf")))
            .andReturn();
        try (PDDocument pdf = Loader.loadPDF(pdfRes.getResponse().getContentAsByteArray())) {
            String pdfText = new PDFTextStripper().getText(pdf);
            assertTrue(pdfText.contains("Bright Dental Portal"));
            assertTrue(pdfText.contains("Online patient appointment booking"));
        }

        MvcResult docxRes = mockMvc.perform(get("/api/projects/" + projectId + "/export/docx").session(sessionA))
            .andExpect(status().isOk())
            .andExpect(header().string("Content-Disposition", containsString("BriefReady_Bright_Dental_Portal_v3.docx")))
            .andReturn();
        try (XWPFDocument docx = new XWPFDocument(new ByteArrayInputStream(docxRes.getResponse().getContentAsByteArray()));
             XWPFWordExtractor extractor = new XWPFWordExtractor(docx)) {
            String docxText = extractor.getText();
            assertTrue(docxText.contains("Bright Dental Portal"));
            assertTrue(docxText.contains("Structured 15-Section Project Brief"));
        }

        // 9. Improvement 3: AES-256-GCM integration storage + Jira & Linear export + duplicate prevention
        when(pmProviderClient.testConnection(eq(IntegrationProvider.JIRA), any(), any(), eq("jira-secret-token-9999")))
            .thenReturn(new ConnectionTestResponse(true, IntegrationProvider.JIRA, "Alice Jira", 1, "Connected"));
        when(pmProviderClient.listTargets(eq(IntegrationProvider.JIRA), any(), any(), eq("jira-secret-token-9999")))
            .thenReturn(List.of(new IntegrationTargetDto("10001", "BD", "Bright Dental")));
        when(pmProviderClient.createIssue(
            eq(IntegrationProvider.JIRA), any(), any(), eq("jira-secret-token-9999"), eq("BD"), any(), any(), any()
        )).thenReturn(new PmProviderClient.CreatedRemoteIssue("10050", "BD-1", "https://example.atlassian.net/browse/BD-1"));
        when(pmProviderClient.createIssue(
            eq(IntegrationProvider.JIRA), any(), any(), eq("jira-secret-token-9999"), eq("BD2"), any(), any(), any()
        )).thenAnswer(inv -> {
            Thread.sleep(60);
            return new PmProviderClient.CreatedRemoteIssue("10051", "BD2-1", "https://example.atlassian.net/browse/BD2-1");
        });

        // SSRF check: internal/metadata Jira URL rejected immediately at creation time (400 Bad Request)
        mockMvc.perform(post("/api/integrations").with(csrf()).session(sessionA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "provider", "JIRA",
                    "displayName", "Unsafe Metadata Jira",
                    "siteUrl", "http://169.254.169.254/latest/meta-data/",
                    "accountEmail", "alice@brightdental.com",
                    "apiToken", "jira-secret-token-9999"
                ))))
            .andExpect(status().isBadRequest());

        MvcResult connCreated = mockMvc.perform(post("/api/integrations").with(csrf()).session(sessionA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "provider", "JIRA",
                    "displayName", "Bright Jira Cloud",
                    "siteUrl", "https://brightdental.atlassian.net",
                    "accountEmail", "alice@brightdental.com",
                    "apiToken", "jira-secret-token-9999"
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.secretHint").value("****9999"))
            .andReturn();

        UUID connId = UUID.fromString(mapper.readTree(connCreated.getResponse().getContentAsString()).path("id").asText());
        var storedConn = connectionRepository.findById(connId).orElseThrow();
        assertNotEquals("jira-secret-token-9999", storedConn.getEncryptedSecretBlob());
        assertEquals("jira-secret-token-9999", cryptoService.decrypt(storedConn.getEncryptedSecretBlob()));

        mockMvc.perform(post("/api/integrations/" + connId + "/test").with(csrf()).session(sessionA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.ok").value(true));

        mockMvc.perform(get("/api/integrations/" + connId + "/targets").session(sessionA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].key").value("BD"));

        // Export req-0 (CONFIRMED + VERIFIED -> CREATED) and req-1 (UNCLEAR -> SKIPPED_UNCONFIRMED)
        mockMvc.perform(post("/api/projects/" + projectId + "/integrations/export").with(csrf()).session(sessionA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "connectionId", connId,
                    "targetKey", "BD",
                    "requirementKeys", List.of("req-0", "req-1"),
                    "issueType", "Task"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.createdCount").value(1))
            .andExpect(jsonPath("$.skippedInvalidCount").value(1))
            .andExpect(jsonPath("$.results[0].externalIssueKey").value("BD-1"))
            .andExpect(jsonPath("$.results[1].status").value("SKIPPED_UNCONFIRMED"));

        // Re-running export prevents duplicate issue creation via ExternalIssueMapping
        mockMvc.perform(post("/api/projects/" + projectId + "/integrations/export").with(csrf()).session(sessionA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "connectionId", connId,
                    "targetKey", "BD",
                    "requirementKeys", List.of("req-0"),
                    "issueType", "Task"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.createdCount").value(0))
            .andExpect(jsonPath("$.skippedAlreadyExportedCount").value(1))
            .andExpect(jsonPath("$.results[0].status").value("ALREADY_EXPORTED"));

            verify(pmProviderClient, times(1)).createIssue(
                eq(IntegrationProvider.JIRA), any(), any(), eq("jira-secret-token-9999"), eq("BD"), any(), any(), any()
            );

            // Concurrent duplicate export simulation -> per-project lock prevents duplicate remote issue creation
            var latch = new java.util.concurrent.CountDownLatch(1);
            var pool = java.util.concurrent.Executors.newFixedThreadPool(2);
            try {
                String body = mapper.writeValueAsString(Map.of(
                    "connectionId", connId,
                    "targetKey", "BD2",
                    "requirementKeys", List.of("req-0"),
                    "issueType", "Task"
                ));
                var f1 = pool.submit(() -> {
                    latch.await();
                    return mockMvc.perform(post("/api/projects/" + projectId + "/integrations/export").with(csrf()).session(sessionA)
                        .contentType(MediaType.APPLICATION_JSON).content(body)).andReturn();
                });
                var f2 = pool.submit(() -> {
                    latch.await();
                    return mockMvc.perform(post("/api/projects/" + projectId + "/integrations/export").with(csrf()).session(sessionA)
                        .contentType(MediaType.APPLICATION_JSON).content(body)).andReturn();
                });
                latch.countDown();
                var r1 = mapper.readTree(f1.get().getResponse().getContentAsString());
                var r2 = mapper.readTree(f2.get().getResponse().getContentAsString());
                assertEquals(1, r1.path("createdCount").asInt() + r2.path("createdCount").asInt());
                assertEquals(1, r1.path("skippedAlreadyExportedCount").asInt() + r2.path("skippedAlreadyExportedCount").asInt());
            } finally {
                pool.shutdownNow();
            }
            verify(pmProviderClient, times(1)).createIssue(
                eq(IntegrationProvider.JIRA), any(), any(), eq("jira-secret-token-9999"), eq("BD2"), any(), any(), any()
            );

        // Clean up test project meta & deletion check
        mockMvc.perform(patch("/api/projects/" + projectId).with(csrf()).session(sessionA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "title", "Bright Dental Portal Final",
                    "status", "ARCHIVED"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.title").value("Bright Dental Portal Final"));

        mockMvc.perform(delete("/api/projects/" + projectId).with(csrf()).session(sessionA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.deleted").value(true));
    }

    @Test
    void hardensPdfUnicodeWrappingCollaborationLocksAndBadUuidErrors() throws Exception {
        var session = new MockHttpSession();
        mockMvc.perform(post("/api/auth/register").with(csrf()).session(session)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "name", "Hardening Tester",
                    "email", "hardening@briefready.test",
                    "password", "StrongPass!2026"
                ))))
            .andExpect(status().isCreated());

        // Malformed UUID returns 400 Bad Request (never 500)
        mockMvc.perform(get("/api/projects/not-a-valid-uuid").session(session))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400));

        String longUrl = "https://api.briefready.example.com/v1/webhooks/customers/invoices/tax-receipts/"
            + "abcdefghijklmnopqrstuvwxyz0123456789abcdefghijklmnopqrstuvwxyz";
        ProjectVersionPayload unicodePayload = samplePayload(
            "Budget: ₹50,000 (€1,200) — Endpoint " + longUrl + " 🚀",
            "Need portal for ₹50,000 budget connecting to " + longUrl + " 🚀"
        );

        MvcResult createdRes = mockMvc.perform(post("/api/projects").with(csrf()).session(session)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "title", "Unicode & URL Stress Spec ₹",
                    "clientName", "Global Client €",
                    "description", "Multi-currency + long URL test",
                    "projectType", "WEBSITE_WEB_APP",
                    "initialPayload", unicodePayload,
                    "changeSummary", "Unicode test"
                ))))
            .andExpect(status().isCreated())
            .andReturn();

        UUID projectId = UUID.fromString(mapper.readTree(createdRes.getResponse().getContentAsString())
            .path("project").path("id").asText());

        // PDF renders currency & wrapped long URL without WinAnsi crashes or truncated segments
        byte[] pdfBytes = mockMvc.perform(get("/api/projects/" + projectId + "/export/pdf").session(session))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsByteArray();

        try (var pdf = org.apache.pdfbox.Loader.loadPDF(pdfBytes)) {
            String extracted = new org.apache.pdfbox.text.PDFTextStripper().getText(pdf);
            assertTrue(extracted.contains("INR 50,000"));
            assertTrue(extracted.contains("EUR 1,200"));
            assertTrue(extracted.contains("tax-receipts"));
        }

        // DOCX preserves full Unicode characters cleanly
        byte[] docxBytes = mockMvc.perform(get("/api/projects/" + projectId + "/export/docx").session(session))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsByteArray();
        try (var zis = new java.util.zip.ZipInputStream(new java.io.ByteArrayInputStream(docxBytes))) {
            String docXml = "";
            java.util.zip.ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                if ("word/document.xml".equals(entry.getName())) {
                    docXml = new String(zis.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
                }
            }
            assertTrue(docXml.contains("₹50,000"));
            assertTrue(docXml.contains(longUrl));
        }

        // Review link with disabled decisions/answers/comments enforces 403 permissions
        MvcResult lockedReviewRes = mockMvc.perform(post("/api/reviews/projects/" + projectId).with(csrf()).session(session)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "label", "Read-Only Share",
                    "expiresInDays", 7,
                    "allowComments", false,
                    "allowRequirementDecisions", false,
                    "allowQuestionAnswers", false,
                    "showInternalNotes", false
                ))))
            .andExpect(status().isCreated())
            .andReturn();
        String lockedToken = mapper.readTree(lockedReviewRes.getResponse().getContentAsString()).path("shareToken").asText();

        mockMvc.perform(post("/api/public/reviews/" + lockedToken + "/decisions")
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "requirementKey", "req-0",
                    "status", "APPROVED",
                    "actorName", "Client"
                ))))
            .andExpect(status().isForbidden());

        // Active comment review deduplicates rapid duplicate client comments within 5s
        MvcResult openReviewRes = mockMvc.perform(post("/api/reviews/projects/" + projectId).with(csrf()).session(session)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of(
                    "label", "Comment Dedupe Share",
                    "expiresInDays", 7,
                    "allowComments", true,
                    "allowRequirementDecisions", true,
                    "allowQuestionAnswers", true,
                    "showInternalNotes", false
                ))))
            .andExpect(status().isCreated())
            .andReturn();
        String openToken = mapper.readTree(openReviewRes.getResponse().getContentAsString()).path("shareToken").asText();

        String commentBody = mapper.writeValueAsString(Map.of(
            "authorName", "Elena Client",
            "body", "Please keep webhook retries idempotent."
        ));
        mockMvc.perform(post("/api/public/reviews/" + openToken + "/comments")
                .contentType(MediaType.APPLICATION_JSON).content(commentBody))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.comments", hasSize(1)));
        mockMvc.perform(post("/api/public/reviews/" + openToken + "/comments")
                .contentType(MediaType.APPLICATION_JSON).content(commentBody))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.comments", hasSize(1)));
    }

    private ProjectVersionPayload samplePayload(String overview, String rawRequest) {
        return new ProjectVersionPayload(
            rawRequest,
            ProjectType.WEBSITE_WEB_APP,
            "Website / Web Application",
            "EXPLICIT",
            "Selected Website",
            "Summary for Bright Dental.",
            List.of(
                new RequirementStateItem(
                    "Online patient appointment booking",
                    RequirementClassification.CONFIRMED,
                    new SourceEvidence("patient booking", 13, 28, VerificationStatus.VERIFIED, null),
                    "Confirmed verbatim.",
                    SemanticCategory.FUNCTIONAL_REQUIREMENT,
                    false,
                    true,
                    "patient booking"
                ),
                new RequirementStateItem(
                    "Fast responsive design",
                    RequirementClassification.UNCLEAR,
                    new SourceEvidence("website", 29, 36, VerificationStatus.VERIFIED, null),
                    "Subjective aesthetic requirement.",
                    SemanticCategory.DESIGN_REQUIREMENT,
                    false,
                    false,
                    "website"
                )
            ),
            new RequirementCounts(1, 1, 0, 2, 0, 0),
            List.of(),
            List.of(),
            List.of(
                new com.briefready.backend.domain.PrioritisedQuestion(
                    "q-1",
                    "What is the target clinic launch date?",
                    com.briefready.backend.domain.QuestionPriority.MEDIUM,
                    "Establishes launch milestones.",
                    "Delays deployment.",
                    "Timeline",
                    List.of(com.briefready.backend.domain.ImpactDimension.DELIVERY_TIMELINE)
                )
            ),
            new EditableBrief(
                overview,
                "Enable patient booking online.",
                "Clinic patients",
                List.of("Online patient appointment booking"),
                List.of("Fast responsive design"),
                List.of("Hosting details"),
                List.of("Online patient appointment booking"),
                List.of("Responsive mobile layout"),
                List.of("To be confirmed."),
                List.of("Patient Booking Portal (Confirmed)"),
                List.of("Clinic branding assets"),
                List.of("[MEDIUM] What is the target clinic launch date?"),
                List.of("Public booking unless portal login added."),
                "Patients can submit valid appointment slots.",
                List.of("Hosting — To be confirmed."),
                "To be confirmed."
            ),
            List.of(new DeliverableItem("del-1", "Patient Booking Website", "Booking portal", "patient booking", "Confirmed", null, false)),
            "Human review required.",
            Map.of(),
            Map.of()
        );
    }
}
