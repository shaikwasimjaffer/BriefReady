package com.briefready.backend.service;

import com.briefready.backend.domain.ImpactDimension;
import com.briefready.backend.domain.MissingChecklistItem;
import com.briefready.backend.domain.ProjectType;
import com.briefready.backend.domain.RequirementClassification;
import com.briefready.backend.domain.VerificationStatus;
import com.briefready.backend.domain.VerifiedRequirement;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * Lightweight, bounded, context-aware rule-based missing-information detector.
 * Evaluates only decisions relevant to the resolved project category and avoids
 * flagging irrelevant integrations or already-confirmed requirements.
 */
@Service
public class MissingInformationChecklistService {

    public static final String UNRESOLVED_STATUS = "To be confirmed.";
    private static final int MAX_CHECKLIST_ITEMS = 7;

    private record ChecklistRule(
        String id,
        String topic,
        String reason,
        Set<String> keywords,
        List<ImpactDimension> dimensions,
        boolean conditionalOnCommerce
    ) {
    }

    private static final List<ChecklistRule> WEB_RULES = List.of(
        new ChecklistRule(
            "web-pages",
            "Core pages, target audience, and main user workflows",
            "Page count, user flows, and audience expectations define frontend scope and effort.",
            Set.of("page", "pages", "section", "sections", "route", "landing page", "sitemap"),
            List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.DEVELOPMENT_EFFORT),
            false
        ),
        new ChecklistRule(
            "web-roles-auth",
            "User roles, authentication, and permission boundaries",
            "Authentication and role separation (e.g., customer vs. admin) shape security and backend architecture.",
            Set.of("jwt", "oauth", "password", "sso", "rbac", "two-factor"),
            List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.PROJECT_SCOPE),
            false
        ),
        new ChecklistRule(
            "web-payments",
            "Payment gateway and checkout requirements",
            "Online purchasing requires selecting a payment provider, currency, and order-confirmation workflow.",
            Set.of("stripe", "razorpay", "paypal", "square", "adyen"),
            List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.PROJECT_SCOPE),
            true
        ),
        new ChecklistRule(
            "web-data-content",
            "Data storage, content ownership, and external integrations",
            "Clarifies database needs, who provides copy/product media, and any third-party tools.",
            Set.of("postgres", "mysql", "mongodb", "cms", "contentful", "sanity", "shopify"),
            List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.TECHNICAL_ARCHITECTURE),
            false
        ),
        new ChecklistRule(
            "web-responsive",
            "Responsive breakpoints and browser/device support",
            "Defines measurable viewport targets beyond informal terms like mobile-friendly.",
            Set.of("ios 17", "android 14", "chrome", "safari", "firefox", "wcag", "breakpoint"),
            List.of(ImpactDimension.ACCEPTANCE_CRITERIA, ImpactDimension.DEVELOPMENT_EFFORT),
            false
        ),
        new ChecklistRule(
            "web-hosting",
            "Hosting, domain ownership, and deployment environment",
            "Determines deployment setup, SSL, DNS ownership, and operational handoff.",
            Set.of("vercel", "netlify", "aws", "gcp", "azure", "cloudflare", "heroku", "digitalocean"),
            List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.DELIVERY_TIMELINE),
            false
        ),
        new ChecklistRule(
            "web-timeline-acceptance",
            "Delivery timeline, budget, and acceptance criteria",
            "Concrete deadlines and sign-off standards prevent scope disputes at handoff.",
            Set.of("deadline", "milestone", "budget", "acceptance", "sign-off"),
            List.of(ImpactDimension.DELIVERY_TIMELINE, ImpactDimension.ACCEPTANCE_CRITERIA),
            false
        )
    );

    private static final List<ChecklistRule> MOBILE_RULES = List.of(
        new ChecklistRule(
            "mobile-platforms",
            "Target mobile OS versions and supported devices",
            "Platform scope (Android/iOS, minimum OS versions, phone vs. tablet) determines stack and test matrix.",
            Set.of("ios", "android", "iphone", "ipad", "react native", "flutter", "kotlin", "swift"),
            List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.DEVELOPMENT_EFFORT),
            false
        ),
        new ChecklistRule(
            "mobile-screens-offline",
            "Core screens, offline behaviour, and local sync",
            "Screen inventory and offline/sync expectations significantly affect mobile storage and state design.",
            Set.of("offline", "local storage", "sqlite", "room", "realm"),
            List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.TECHNICAL_ARCHITECTURE),
            false
        ),
        new ChecklistRule(
            "mobile-auth-backend",
            "User authentication, backend API, and data storage",
            "Clarifies whether user accounts, cloud sync, or a companion backend service must be built.",
            Set.of("oauth", "jwt", "firebase auth", "rest api", "graphql", "backend"),
            List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.PROJECT_SCOPE),
            false
        ),
        new ChecklistRule(
            "mobile-notifications-permissions",
            "Push notification triggers and device permissions",
            "Notification types, scheduling, and OS permissions (sensors/health/location) affect scope and review.",
            Set.of("fcm", "apns", "permission", "healthkit", "health connect", "gps"),
            List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.DEVELOPMENT_EFFORT),
            false
        ),
        new ChecklistRule(
            "mobile-store",
            "App Store / Play Store publishing and developer account ownership",
            "Store accounts, privacy policy, and review lead times affect release planning.",
            Set.of("app store", "play store", "testflight", "google play console"),
            List.of(ImpactDimension.DELIVERY_TIMELINE, ImpactDimension.ACCEPTANCE_CRITERIA),
            false
        ),
        new ChecklistRule(
            "mobile-timeline-acceptance",
            "Delivery timeline, budget, and acceptance criteria",
            "Explicit milestones and completion criteria align expectations before development.",
            Set.of("deadline", "milestone", "budget", "acceptance", "sign-off"),
            List.of(ImpactDimension.DELIVERY_TIMELINE, ImpactDimension.ACCEPTANCE_CRITERIA),
            false
        )
    );

    private static final List<ChecklistRule> API_RULES = List.of(
        new ChecklistRule(
            "api-contracts",
            "API consumers, endpoints, and request/response contracts",
            "Endpoint operations, payload schemas, and OpenAPI expectations define the backend contract.",
            Set.of("openapi", "swagger", "graphql", "json schema", "endpoint"),
            List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.TECHNICAL_ARCHITECTURE),
            false
        ),
        new ChecklistRule(
            "api-auth",
            "Authentication, authorization, and rate-limiting rules",
            "Security controls (JWT, OAuth2, API keys, RBAC, throttling) are critical before implementation.",
            Set.of("jwt", "oauth", "api key", "rbac", "rate limit", "throttl"),
            List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.PROJECT_SCOPE),
            false
        ),
        new ChecklistRule(
            "api-data-model",
            "Data model, database engine, and external integrations",
            "Persistence schema and third-party dependencies determine database setup and failure handling.",
            Set.of("postgres", "mysql", "mongodb", "redis", "dynamodb", "webhook"),
            List.of(ImpactDimension.TECHNICAL_ARCHITECTURE, ImpactDimension.DEVELOPMENT_EFFORT),
            false
        ),
        new ChecklistRule(
            "api-reliability",
            "Error handling, logging/monitoring, and performance SLAs",
            "Defines latency, throughput, audit logging, and operational observability requirements.",
            Set.of("latency", "throughput", "sla", "prometheus", "opentelemetry", "monitoring"),
            List.of(ImpactDimension.ACCEPTANCE_CRITERIA, ImpactDimension.TECHNICAL_ARCHITECTURE),
            false
        ),
        new ChecklistRule(
            "api-deployment",
            "Deployment environment, timeline, and acceptance tests",
            "Cloud/container target and test criteria govern delivery and handoff.",
            Set.of("docker", "kubernetes", "aws", "gcp", "deadline", "acceptance", "milestone"),
            List.of(ImpactDimension.DELIVERY_TIMELINE, ImpactDimension.ACCEPTANCE_CRITERIA),
            false
        )
    );

    private static final List<ChecklistRule> GENERIC_CORE_RULES = List.of(
        new ChecklistRule(
            "core-platform-scope",
            "Target platform (web, mobile, or API) and core deliverables",
            "The request does not yet identify enough technical detail to determine platform or core features.",
            Set.of("website", "web app", "mobile", "ios", "android", "api", "backend"),
            List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.TECHNICAL_ARCHITECTURE),
            false
        ),
        new ChecklistRule(
            "core-users-workflows",
            "Target users, roles, and primary workflows",
            "Knowing who uses the system and what actions they perform is required to scope effort.",
            Set.of("user", "customer", "admin", "workflow", "role"),
            List.of(ImpactDimension.PROJECT_SCOPE, ImpactDimension.DEVELOPMENT_EFFORT),
            false
        ),
        new ChecklistRule(
            "core-timeline-acceptance",
            "Delivery timeline, hosting, and acceptance criteria",
            "Target schedule, deployment ownership, and completion standards must be confirmed prior to build.",
            Set.of("deadline", "milestone", "budget", "acceptance", "hosting"),
            List.of(ImpactDimension.DELIVERY_TIMELINE, ImpactDimension.ACCEPTANCE_CRITERIA),
            false
        )
    );

    public List<MissingChecklistItem> evaluate(
        String rawText,
        ProjectType resolvedTypeOrNull,
        List<VerifiedRequirement> verifiedRequirements
    ) {
        String normalizedRaw = rawText == null ? "" : rawText.toLowerCase(Locale.ROOT);
        String confirmedText = verifiedRequirements.stream()
            .filter(r -> r.classification() == RequirementClassification.CONFIRMED
                && r.sourceEvidence().verificationStatus() == VerificationStatus.VERIFIED)
            .map(r -> (r.requirement() + " " + safe(r.sourceEvidence().sourceQuote())).toLowerCase(Locale.ROOT))
            .collect(Collectors.joining(" "));

        boolean commerceMentioned = normalizedRaw.contains("shop")
            || normalizedRaw.contains("store")
            || normalizedRaw.contains("ecommerce")
            || normalizedRaw.contains("e-commerce")
            || normalizedRaw.contains("purchase")
            || normalizedRaw.contains("pay")
            || normalizedRaw.contains("checkout")
            || normalizedRaw.contains("cart");

        List<ChecklistRule> rules = selectRules(resolvedTypeOrNull);
        List<MissingChecklistItem> items = new ArrayList<>();

        for (ChecklistRule rule : rules) {
            if (rule.conditionalOnCommerce() && !commerceMentioned) {
                continue;
            }
            boolean alreadyConfirmed = rule.keywords().stream().anyMatch(confirmedText::contains);
            if (!alreadyConfirmed) {
                items.add(new MissingChecklistItem(
                    rule.id(),
                    rule.topic(),
                    rule.reason(),
                    UNRESOLVED_STATUS,
                    rule.dimensions()
                ));
            }
            if (items.size() >= MAX_CHECKLIST_ITEMS) {
                break;
            }
        }
        return items;
    }

    private List<ChecklistRule> selectRules(ProjectType resolvedTypeOrNull) {
        if (resolvedTypeOrNull == null || resolvedTypeOrNull == ProjectType.AUTO_DETECT) {
            return GENERIC_CORE_RULES;
        }
        return switch (resolvedTypeOrNull) {
            case WEBSITE_WEB_APP -> WEB_RULES;
            case MOBILE_APP -> MOBILE_RULES;
            case API_BACKEND_SERVICE -> API_RULES;
            case AUTO_DETECT -> GENERIC_CORE_RULES;
        };
    }

    private String safe(String value) {
        return value == null ? "" : value;
    }
}
