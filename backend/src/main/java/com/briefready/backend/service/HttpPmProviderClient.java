package com.briefready.backend.service;

import com.briefready.backend.dto.IntegrationDtos.ConnectionTestResponse;
import com.briefready.backend.dto.IntegrationDtos.IntegrationProvider;
import com.briefready.backend.dto.IntegrationDtos.IntegrationTargetDto;
import com.briefready.backend.exception.AiAnalysisException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.net.InetAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * Real HTTP client communicating with Atlassian Jira Cloud REST API v3 and Linear GraphQL API.
 */
@Service
public class HttpPmProviderClient implements PmProviderClient {

    private static final String LINEAR_GRAPHQL_URL = "https://api.linear.app/graphql";
    private static final Duration TIMEOUT = Duration.ofSeconds(15);

    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;

    public HttpPmProviderClient() {
        this.httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();
        this.objectMapper = new ObjectMapper();
    }

    @Override
    public ConnectionTestResponse testConnection(
        IntegrationProvider provider,
        String siteUrl,
        String accountEmail,
        String secretToken
    ) {
        return switch (provider) {
            case JIRA -> testJiraConnection(siteUrl, accountEmail, secretToken);
            case LINEAR -> testLinearConnection(secretToken);
        };
    }

    @Override
    public List<IntegrationTargetDto> listTargets(
        IntegrationProvider provider,
        String siteUrl,
        String accountEmail,
        String secretToken
    ) {
        return switch (provider) {
            case JIRA -> fetchJiraProjects(siteUrl, accountEmail, secretToken);
            case LINEAR -> fetchLinearTeams(secretToken);
        };
    }

    @Override
    public CreatedRemoteIssue createIssue(
        IntegrationProvider provider,
        String siteUrl,
        String accountEmail,
        String secretToken,
        String targetKey,
        String issueType,
        String summary,
        String description
    ) {
        return switch (provider) {
            case JIRA -> createJiraIssue(siteUrl, accountEmail, secretToken, targetKey, issueType, summary, description);
            case LINEAR -> createLinearIssue(secretToken, targetKey, summary, description);
        };
    }

    private ConnectionTestResponse testJiraConnection(String siteUrl, String accountEmail, String secretToken) {
        String base = validateSafeSiteUrl(siteUrl);
        JsonNode myself = getJiraJson(base + "/rest/api/3/myself", accountEmail, secretToken);
        List<IntegrationTargetDto> projects = fetchJiraProjects(base, accountEmail, secretToken);
        String identity = myself.path("displayName").asText(myself.path("emailAddress").asText("Jira User"));
        return new ConnectionTestResponse(
            true,
            IntegrationProvider.JIRA,
            identity,
            projects.size(),
            "Connected cleanly to Jira Cloud as " + identity + " (" + projects.size() + " project(s) visible)."
        );
    }

    private List<IntegrationTargetDto> fetchJiraProjects(String siteUrl, String accountEmail, String secretToken) {
        String base = validateSafeSiteUrl(siteUrl);
        JsonNode root = getJiraJson(base + "/rest/api/3/project/search?maxResults=50", accountEmail, secretToken);
        List<IntegrationTargetDto> projects = new ArrayList<>();
        for (JsonNode node : root.path("values")) {
            projects.add(new IntegrationTargetDto(
                node.path("id").asText(),
                node.path("key").asText(),
                node.path("name").asText()
            ));
        }
        return projects;
    }

    private CreatedRemoteIssue createJiraIssue(
        String siteUrl,
        String accountEmail,
        String secretToken,
        String projectKey,
        String issueType,
        String summary,
        String description
    ) {
        String base = validateSafeSiteUrl(siteUrl);
        String resolvedType = (issueType == null || issueType.isBlank()) ? "Task" : issueType.trim();
        ObjectNode body = objectMapper.createObjectNode();
        ObjectNode fields = body.putObject("fields");
        fields.putObject("project").put("key", projectKey);
        fields.put("summary", truncate(summary, 250));
        fields.putObject("issuetype").put("name", resolvedType);

        ObjectNode adf = fields.putObject("description");
        adf.put("type", "doc");
        adf.put("version", 1);
        ArrayNode content = adf.putArray("content");
        for (String line : description.split("\n")) {
            ObjectNode para = content.addObject();
            para.put("type", "paragraph");
            ArrayNode textArray = para.putArray("content");
            ObjectNode textNode = textArray.addObject();
            textNode.put("type", "text");
            textNode.put("text", line.isBlank() ? " " : line);
        }

        JsonNode created = postJiraJson(base + "/rest/api/3/issue", accountEmail, secretToken, body);
        String id = created.path("id").asText();
        String key = created.path("key").asText();
        return new CreatedRemoteIssue(id, key, base + "/browse/" + key);
    }

    private ConnectionTestResponse testLinearConnection(String secretToken) {
        String query = "query { viewer { id name email } teams(first: 50) { nodes { id key name } } }";
        JsonNode data = postLinearGraphql(secretToken, query, null);
        JsonNode viewer = data.path("viewer");
        String identity = viewer.path("name").asText(viewer.path("email").asText("Linear User"));
        int teamsCount = data.path("teams").path("nodes").size();
        return new ConnectionTestResponse(
            true,
            IntegrationProvider.LINEAR,
            identity,
            teamsCount,
            "Connected cleanly to Linear as " + identity + " (" + teamsCount + " team(s) visible)."
        );
    }

    private List<IntegrationTargetDto> fetchLinearTeams(String secretToken) {
        String query = "query { teams(first: 50) { nodes { id key name } } }";
        JsonNode data = postLinearGraphql(secretToken, query, null);
        List<IntegrationTargetDto> teams = new ArrayList<>();
        for (JsonNode node : data.path("teams").path("nodes")) {
            teams.add(new IntegrationTargetDto(
                node.path("id").asText(),
                node.path("id").asText(),
                node.path("name").asText() + " (" + node.path("key").asText() + ")"
            ));
        }
        return teams;
    }

    private CreatedRemoteIssue createLinearIssue(
        String secretToken,
        String teamId,
        String title,
        String description
    ) {
        String mutation = """
            mutation CreateBriefReadyIssue($teamId: String!, $title: String!, $description: String!) {
              issueCreate(input: { teamId: $teamId, title: $title, description: $description }) {
                success
                issue {
                  id
                  identifier
                  url
                  title
                }
              }
            }
            """;
        JsonNode data = postLinearGraphql(
            secretToken,
            mutation,
            Map.of(
                "teamId", teamId,
                "title", truncate(title, 250),
                "description", description
            )
        );
        JsonNode result = data.path("issueCreate");
        if (!result.path("success").asBoolean(false)) {
            throw new AiAnalysisException(HttpStatus.BAD_GATEWAY, "Linear issueCreate mutation reported failure.");
        }
        JsonNode issue = result.path("issue");
        return new CreatedRemoteIssue(
            issue.path("id").asText(),
            issue.path("identifier").asText(),
            issue.path("url").asText()
        );
    }

    private JsonNode getJiraJson(String url, String email, String token) {
        try {
            HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                .timeout(TIMEOUT)
                .header("Authorization", basicHeader(email, token))
                .header("Accept", "application/json")
                .GET()
                .build();
            return sendAndParse(request, "Jira Cloud");
        } catch (AiAnalysisException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new AiAnalysisException(HttpStatus.BAD_GATEWAY, "Unable to reach Jira Cloud: " + sanitizeError(ex.getMessage()));
        }
    }

    private JsonNode postJiraJson(String url, String email, String token, ObjectNode body) {
        try {
            String json = objectMapper.writeValueAsString(body);
            HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                .timeout(TIMEOUT)
                .header("Authorization", basicHeader(email, token))
                .header("Accept", "application/json")
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8))
                .build();
            return sendAndParse(request, "Jira Cloud");
        } catch (AiAnalysisException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new AiAnalysisException(HttpStatus.BAD_GATEWAY, "Jira issue creation failed: " + sanitizeError(ex.getMessage()));
        }
    }

    private JsonNode postLinearGraphql(String token, String query, Map<String, Object> variables) {
        try {
            ObjectNode payload = objectMapper.createObjectNode();
            payload.put("query", query);
            if (variables != null) {
                payload.set("variables", objectMapper.valueToTree(variables));
            }
            HttpRequest request = HttpRequest.newBuilder(URI.create(LINEAR_GRAPHQL_URL))
                .timeout(TIMEOUT)
                .header("Authorization", token.trim())
                .header("Accept", "application/json")
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload), StandardCharsets.UTF_8))
                .build();
            JsonNode root = sendAndParse(request, "Linear");
            if (root.has("errors") && root.get("errors").isArray() && !root.get("errors").isEmpty()) {
                String msg = root.get("errors").get(0).path("message").asText("GraphQL query error");
                throw new AiAnalysisException(HttpStatus.BAD_GATEWAY, "Linear returned an error: " + sanitizeError(msg));
            }
            return root.path("data");
        } catch (AiAnalysisException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new AiAnalysisException(HttpStatus.BAD_GATEWAY, "Unable to reach Linear API: " + sanitizeError(ex.getMessage()));
        }
    }

    private JsonNode sendAndParse(HttpRequest request, String providerLabel) throws Exception {
        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        if (response.statusCode() == 401 || response.statusCode() == 403) {
            throw new AiAnalysisException(
                HttpStatus.BAD_GATEWAY,
                providerLabel + " rejected the supplied API credentials (HTTP " + response.statusCode() + "). Verify token permissions and site configuration."
            );
        }
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new AiAnalysisException(
                HttpStatus.BAD_GATEWAY,
                providerLabel + " responded with HTTP " + response.statusCode() + "."
            );
        }
        return objectMapper.readTree(response.body());
    }

    String validateSafeSiteUrl(String siteUrl) {
        return sanitizeAndValidateSiteUrl(siteUrl);
    }

    public static String sanitizeAndValidateSiteUrl(String siteUrl) {
        if (siteUrl == null || siteUrl.isBlank()) {
            throw new AiAnalysisException(HttpStatus.BAD_REQUEST, "Jira Cloud site URL (e.g. https://your-team.atlassian.net) is required.");
        }
        URI uri;
        try {
            uri = URI.create(siteUrl.trim().replaceAll("/+$", ""));
        } catch (IllegalArgumentException ex) {
            throw new AiAnalysisException(HttpStatus.BAD_REQUEST, "Invalid Jira site URL.");
        }
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null) {
            throw new AiAnalysisException(HttpStatus.BAD_REQUEST, "Jira site URL must start with https:// and specify a valid hostname.");
        }
        String host = uri.getHost().toLowerCase(Locale.ROOT);
        if ("localhost".equals(host) || "127.0.0.1".equals(host) || "::1".equals(host)) {
            throw new AiAnalysisException(HttpStatus.BAD_REQUEST, "Localhost URLs are not valid Jira Cloud sites.");
        }
        try {
            for (InetAddress addr : InetAddress.getAllByName(host)) {
                byte[] raw = addr.getAddress();
                boolean uniqueLocalIpv6 = raw.length == 16 && (raw[0] & 0xFE) == 0xFC;
                if (addr.isAnyLocalAddress() || addr.isLoopbackAddress() || addr.isLinkLocalAddress()
                    || addr.isSiteLocalAddress() || addr.isMulticastAddress() || uniqueLocalIpv6) {
                    throw new AiAnalysisException(HttpStatus.BAD_REQUEST, "Private or link-local Jira URLs are blocked.");
                }
            }
        } catch (AiAnalysisException ex) {
            throw ex;
        } catch (Exception ignored) {
            // Public DNS lookup failure will surface cleanly during HTTP request
        }
        return uri.toString();
    }

    private String basicHeader(String email, String token) {
        if (email == null || email.isBlank()) {
            throw new AiAnalysisException(HttpStatus.BAD_REQUEST, "Jira account email is required for Atlassian Cloud API authentication.");
        }
        String pair = email.trim() + ":" + token.trim();
        return "Basic " + Base64.getEncoder().encodeToString(pair.getBytes(StandardCharsets.UTF_8));
    }

    private String truncate(String s, int max) {
        if (s == null) {
            return "";
        }
        return s.length() <= max ? s : s.substring(0, max - 3) + "...";
    }

    private String sanitizeError(String msg) {
        if (msg == null) {
            return "Upstream request error.";
        }
        return msg.replaceAll("(?i)(basic|bearer|lin_api_|atat[a-z0-9_-]*)[\\s:=]*\\S+", "[REDACTED]");
    }
}
