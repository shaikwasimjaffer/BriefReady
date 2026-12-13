package com.briefready.backend.repository;

import com.briefready.backend.entity.ClarificationResponseEntity;
import com.briefready.backend.entity.ClientReviewEntity;
import com.briefready.backend.entity.ExternalIssueMappingEntity;
import com.briefready.backend.entity.IntegrationConnectionEntity;
import com.briefready.backend.entity.ProjectEntity;
import com.briefready.backend.entity.ProjectVersionEntity;
import com.briefready.backend.entity.RequirementApprovalEntity;
import com.briefready.backend.entity.ReviewCommentEntity;
import com.briefready.backend.entity.UserEntity;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * Thread-safe, capacity-bounded in-memory persistence store replacing PostgreSQL/JPA
 * for single-instance deployment without a database dependency.
 */
@Component
public class InMemoryBriefReadyStore {

    static final int MAX_USERS = 200;
    static final int MAX_PROJECTS = 500;
    static final int MAX_VERSIONS = 2500;
    static final int MAX_REVIEWS = 500;
    static final int MAX_APPROVALS = 5000;
    static final int MAX_ANSWERS = 5000;
    static final int MAX_COMMENTS = 5000;
    static final int MAX_CONNECTIONS = 200;
    static final int MAX_MAPPINGS = 2000;

    private final Object lock = new Object();

    private final Map<UUID, UserEntity> users = new LinkedHashMap<>(32, 0.75f, true);
    private final Map<UUID, ProjectEntity> projects = new LinkedHashMap<>(64, 0.75f, true);
    private final Map<UUID, ProjectVersionEntity> versions = new LinkedHashMap<>(128, 0.75f, true);
    private final Map<UUID, ClientReviewEntity> reviews = new LinkedHashMap<>(64, 0.75f, true);
    private final Map<UUID, RequirementApprovalEntity> approvals = new LinkedHashMap<>(128, 0.75f, true);
    private final Map<UUID, ClarificationResponseEntity> answers = new LinkedHashMap<>(128, 0.75f, true);
    private final Map<UUID, ReviewCommentEntity> comments = new LinkedHashMap<>(128, 0.75f, true);
    private final Map<UUID, IntegrationConnectionEntity> connections = new LinkedHashMap<>(32, 0.75f, true);
    private final Map<UUID, ExternalIssueMappingEntity> mappings = new LinkedHashMap<>(64, 0.75f, true);

    private static <T> void evictOldestIfNeeded(Map<UUID, T> map, int maxCapacity) {
        Iterator<Map.Entry<UUID, T>> it = map.entrySet().iterator();
        while (map.size() >= maxCapacity && it.hasNext()) {
            it.next();
            it.remove();
        }
    }

    // ---- Users ----

    public UserEntity saveUser(UserEntity user) {
        synchronized (lock) {
            boolean isNew = user.getId() == null || !users.containsKey(user.getId());
            if (isNew) {
                user.onCreate();
                if (users.size() >= MAX_USERS) {
                    Iterator<Map.Entry<UUID, UserEntity>> it = users.entrySet().iterator();
                    while (users.size() >= MAX_USERS && it.hasNext()) {
                        Map.Entry<UUID, UserEntity> entry = it.next();
                        if (!entry.getValue().isDemo()) {
                            it.remove();
                        }
                    }
                }
            } else {
                user.onUpdate();
            }
            users.put(user.getId(), user);
            return user;
        }
    }

    public Optional<UserEntity> findUserByEmailIgnoreCase(String email) {
        if (email == null) {
            return Optional.empty();
        }
        String normalized = email.trim().toLowerCase(Locale.ROOT);
        synchronized (lock) {
            return users.values().stream()
                .filter(u -> u.getEmail() != null && u.getEmail().toLowerCase(Locale.ROOT).equals(normalized))
                .findFirst();
        }
    }

    public boolean existsUserByEmailIgnoreCase(String email) {
        return findUserByEmailIgnoreCase(email).isPresent();
    }

    // ---- Projects ----

    public ProjectEntity saveProject(ProjectEntity project) {
        synchronized (lock) {
            boolean isNew = project.getId() == null || !projects.containsKey(project.getId());
            if (isNew) {
                project.onCreate();
                if (projects.size() >= MAX_PROJECTS) {
                    Optional<UUID> evictId = projects.values().stream()
                        .filter(p -> !p.isDemoSeed())
                        .map(ProjectEntity::getId)
                        .findFirst();
                    evictId.ifPresent(this::deleteProjectCascadeLocked);
                }
            } else {
                project.onUpdate();
            }
            projects.put(project.getId(), project);
            return project;
        }
    }

    public Optional<ProjectEntity> findProjectById(UUID id) {
        synchronized (lock) {
            return Optional.ofNullable(projects.get(id));
        }
    }

    public List<ProjectEntity> findProjectsByOwnerOrderByUpdatedDesc(UUID ownerUserId) {
        synchronized (lock) {
            return projects.values().stream()
                .filter(p -> ownerUserId.equals(p.getOwnerUserId()))
                .sorted(Comparator.comparing(ProjectEntity::getUpdatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
        }
    }

    public Optional<ProjectEntity> findProjectByIdAndOwner(UUID id, UUID ownerUserId) {
        synchronized (lock) {
            ProjectEntity found = projects.get(id);
            if (found == null || !ownerUserId.equals(found.getOwnerUserId())) {
                return Optional.empty();
            }
            return Optional.of(found);
        }
    }

    public void deleteProject(ProjectEntity project) {
        if (project == null || project.getId() == null) {
            return;
        }
        synchronized (lock) {
            deleteProjectCascadeLocked(project.getId());
        }
    }

    public void deleteAllProjects(Iterable<ProjectEntity> items) {
        if (items == null) {
            return;
        }
        synchronized (lock) {
            for (ProjectEntity item : items) {
                if (item != null && item.getId() != null) {
                    deleteProjectCascadeLocked(item.getId());
                }
            }
        }
    }

    public void deleteDemoProjectsByOwner(UUID ownerUserId) {
        synchronized (lock) {
            List<UUID> ids = projects.values().stream()
                .filter(p -> ownerUserId.equals(p.getOwnerUserId()) && p.isDemoSeed())
                .map(ProjectEntity::getId)
                .toList();
            ids.forEach(this::deleteProjectCascadeLocked);
        }
    }

    private void deleteProjectCascadeLocked(UUID projectId) {
        projects.remove(projectId);
        Set<UUID> versionIds = versions.values().stream()
            .filter(v -> projectId.equals(v.getProjectId()))
            .map(ProjectVersionEntity::getId)
            .collect(Collectors.toSet());
        versions.keySet().removeAll(versionIds);

        Set<UUID> reviewIds = reviews.values().stream()
            .filter(r -> projectId.equals(r.getProjectId()))
            .map(ClientReviewEntity::getId)
            .collect(Collectors.toSet());
        reviews.keySet().removeAll(reviewIds);

        approvals.values().removeIf(a -> reviewIds.contains(a.getClientReviewId()) || versionIds.contains(a.getProjectVersionId()));
        answers.values().removeIf(a -> reviewIds.contains(a.getClientReviewId()) || versionIds.contains(a.getProjectVersionId()));
        comments.values().removeIf(c -> reviewIds.contains(c.getClientReviewId()) || versionIds.contains(c.getProjectVersionId()));
        mappings.values().removeIf(m -> projectId.equals(m.getProjectId()));
    }

    // ---- Project Versions ----

    public ProjectVersionEntity saveVersion(ProjectVersionEntity version) {
        synchronized (lock) {
            boolean isNew = version.getId() == null || !versions.containsKey(version.getId());
            if (isNew) {
                version.onCreate();
                evictOldestIfNeeded(versions, MAX_VERSIONS);
            }
            versions.put(version.getId(), version);
            return version;
        }
    }

    public Optional<ProjectVersionEntity> findVersionById(UUID id) {
        synchronized (lock) {
            return Optional.ofNullable(versions.get(id));
        }
    }

    public List<ProjectVersionEntity> findVersionsByProjectOrderByNumberDesc(UUID projectId) {
        synchronized (lock) {
            return versions.values().stream()
                .filter(v -> projectId.equals(v.getProjectId()))
                .sorted(Comparator.comparingInt(ProjectVersionEntity::getVersionNumber).reversed())
                .toList();
        }
    }

    public Optional<ProjectVersionEntity> findVersionByIdAndProject(UUID id, UUID projectId) {
        synchronized (lock) {
            ProjectVersionEntity found = versions.get(id);
            if (found == null || !projectId.equals(found.getProjectId())) {
                return Optional.empty();
            }
            return Optional.of(found);
        }
    }

    public Optional<ProjectVersionEntity> findTopVersionByProject(UUID projectId) {
        synchronized (lock) {
            return versions.values().stream()
                .filter(v -> projectId.equals(v.getProjectId()))
                .max(Comparator.comparingInt(ProjectVersionEntity::getVersionNumber));
        }
    }

    public Optional<ProjectVersionEntity> findVersionByProjectAndNumber(UUID projectId, int versionNumber) {
        synchronized (lock) {
            return versions.values().stream()
                .filter(v -> projectId.equals(v.getProjectId()) && v.getVersionNumber() == versionNumber)
                .findFirst();
        }
    }

    // ---- Client Reviews (with bounded eviction + expired grace cleanup) ----

    public ClientReviewEntity saveReview(ClientReviewEntity review) {
        synchronized (lock) {
            pruneStaleExpiredReviewsLocked();
            boolean isNew = review.getId() == null || !reviews.containsKey(review.getId());
            if (isNew) {
                review.onCreate();
                evictOldestIfNeeded(reviews, MAX_REVIEWS);
            }
            reviews.put(review.getId(), review);
            return review;
        }
    }

    public Optional<ClientReviewEntity> findReviewById(UUID id) {
        synchronized (lock) {
            return Optional.ofNullable(reviews.get(id));
        }
    }

    public Optional<ClientReviewEntity> findReviewByTokenHash(String tokenHash) {
        if (tokenHash == null) {
            return Optional.empty();
        }
        synchronized (lock) {
            pruneStaleExpiredReviewsLocked();
            return reviews.values().stream()
                .filter(r -> tokenHash.equals(r.getTokenHash()))
                .findFirst();
        }
    }

    public List<ClientReviewEntity> findReviewsByProjectOrderByCreatedDesc(UUID projectId) {
        synchronized (lock) {
            pruneStaleExpiredReviewsLocked();
            return reviews.values().stream()
                .filter(r -> projectId.equals(r.getProjectId()))
                .sorted(Comparator.comparing(ClientReviewEntity::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
        }
    }

    public List<ClientReviewEntity> findReviewsByProjectIdsOrderByCreatedDesc(List<UUID> projectIds) {
        if (projectIds == null || projectIds.isEmpty()) {
            return List.of();
        }
        Set<UUID> idSet = Set.copyOf(projectIds);
        synchronized (lock) {
            pruneStaleExpiredReviewsLocked();
            return reviews.values().stream()
                .filter(r -> idSet.contains(r.getProjectId()))
                .sorted(Comparator.comparing(ClientReviewEntity::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
        }
    }

    public Optional<ClientReviewEntity> findReviewByIdAndProject(UUID id, UUID projectId) {
        synchronized (lock) {
            ClientReviewEntity found = reviews.get(id);
            if (found == null || !projectId.equals(found.getProjectId())) {
                return Optional.empty();
            }
            return Optional.of(found);
        }
    }

    private void pruneStaleExpiredReviewsLocked() {
        // Keep recently expired links briefly so clients receive an explicit 410 Gone/expired message,
        // while bounding total memory by reaping reviews expired longer than 24h when near capacity.
        if (reviews.size() < MAX_REVIEWS / 2) {
            return;
        }
        Instant cutoff = Instant.now().minus(24, ChronoUnit.HOURS);
        Set<UUID> staleIds = reviews.values().stream()
            .filter(r -> r.getExpiresAt() != null && r.getExpiresAt().isBefore(cutoff))
            .map(ClientReviewEntity::getId)
            .collect(Collectors.toSet());
        if (!staleIds.isEmpty()) {
            reviews.keySet().removeAll(staleIds);
            approvals.values().removeIf(a -> staleIds.contains(a.getClientReviewId()));
            answers.values().removeIf(a -> staleIds.contains(a.getClientReviewId()));
            comments.values().removeIf(c -> staleIds.contains(c.getClientReviewId()));
        }
    }

    // ---- Requirement Approvals ----

    public RequirementApprovalEntity saveApproval(RequirementApprovalEntity approval) {
        synchronized (lock) {
            boolean isNew = approval.getId() == null || !approvals.containsKey(approval.getId());
            if (isNew) {
                approval.onCreate();
                evictOldestIfNeeded(approvals, MAX_APPROVALS);
            }
            approvals.put(approval.getId(), approval);
            return approval;
        }
    }

    public List<RequirementApprovalEntity> findApprovalsByReviewOrderByDecidedAsc(UUID clientReviewId) {
        synchronized (lock) {
            return approvals.values().stream()
                .filter(a -> clientReviewId.equals(a.getClientReviewId()))
                .sorted(Comparator.comparing(RequirementApprovalEntity::getDecidedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();
        }
    }

    public List<RequirementApprovalEntity> findApprovalsByVersion(UUID projectVersionId) {
        synchronized (lock) {
            return approvals.values().stream()
                .filter(a -> projectVersionId.equals(a.getProjectVersionId()))
                .toList();
        }
    }

    public Optional<RequirementApprovalEntity> findApprovalByReviewAndKey(UUID clientReviewId, String requirementKey) {
        synchronized (lock) {
            return approvals.values().stream()
                .filter(a -> clientReviewId.equals(a.getClientReviewId()) && requirementKey.equals(a.getRequirementKey()))
                .findFirst();
        }
    }

    // ---- Clarification Responses ----

    public ClarificationResponseEntity saveAnswer(ClarificationResponseEntity answer) {
        synchronized (lock) {
            boolean isNew = answer.getId() == null || !answers.containsKey(answer.getId());
            if (isNew) {
                answer.onCreate();
                evictOldestIfNeeded(answers, MAX_ANSWERS);
            } else {
                answer.onUpdate();
            }
            answers.put(answer.getId(), answer);
            return answer;
        }
    }

    public List<ClarificationResponseEntity> findAnswersByReviewOrderByRespondedAsc(UUID clientReviewId) {
        synchronized (lock) {
            return answers.values().stream()
                .filter(a -> clientReviewId.equals(a.getClientReviewId()))
                .sorted(Comparator.comparing(ClarificationResponseEntity::getRespondedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();
        }
    }

    public List<ClarificationResponseEntity> findAnswersByVersion(UUID projectVersionId) {
        synchronized (lock) {
            return answers.values().stream()
                .filter(a -> projectVersionId.equals(a.getProjectVersionId()))
                .toList();
        }
    }

    public Optional<ClarificationResponseEntity> findAnswerByReviewAndQuestion(UUID clientReviewId, String questionId) {
        synchronized (lock) {
            return answers.values().stream()
                .filter(a -> clientReviewId.equals(a.getClientReviewId()) && questionId.equals(a.getQuestionId()))
                .findFirst();
        }
    }

    // ---- Review Comments ----

    public ReviewCommentEntity saveComment(ReviewCommentEntity comment) {
        synchronized (lock) {
            boolean isNew = comment.getId() == null || !comments.containsKey(comment.getId());
            if (isNew) {
                comment.onCreate();
                evictOldestIfNeeded(comments, MAX_COMMENTS);
            }
            comments.put(comment.getId(), comment);
            return comment;
        }
    }

    public List<ReviewCommentEntity> findCommentsByReviewOrderByCreatedAsc(UUID clientReviewId) {
        synchronized (lock) {
            return comments.values().stream()
                .filter(c -> clientReviewId.equals(c.getClientReviewId()))
                .sorted(Comparator.comparing(ReviewCommentEntity::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();
        }
    }

    public List<ReviewCommentEntity> findCommentsByVersionOrderByCreatedAsc(UUID projectVersionId) {
        synchronized (lock) {
            return comments.values().stream()
                .filter(c -> projectVersionId.equals(c.getProjectVersionId()))
                .sorted(Comparator.comparing(ReviewCommentEntity::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();
        }
    }

    // ---- Integration Connections ----

    public IntegrationConnectionEntity saveConnection(IntegrationConnectionEntity conn) {
        synchronized (lock) {
            boolean isNew = conn.getId() == null || !connections.containsKey(conn.getId());
            if (isNew) {
                conn.onCreate();
                evictOldestIfNeeded(connections, MAX_CONNECTIONS);
            } else {
                conn.onUpdate();
            }
            connections.put(conn.getId(), conn);
            return conn;
        }
    }

    public Optional<IntegrationConnectionEntity> findConnectionById(UUID id) {
        synchronized (lock) {
            return Optional.ofNullable(connections.get(id));
        }
    }

    public List<IntegrationConnectionEntity> findConnectionsByOwnerOrderByCreatedDesc(UUID ownerUserId) {
        synchronized (lock) {
            return connections.values().stream()
                .filter(c -> ownerUserId.equals(c.getOwnerUserId()))
                .sorted(Comparator.comparing(IntegrationConnectionEntity::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
        }
    }

    public Optional<IntegrationConnectionEntity> findConnectionByIdAndOwner(UUID id, UUID ownerUserId) {
        synchronized (lock) {
            IntegrationConnectionEntity found = connections.get(id);
            if (found == null || !ownerUserId.equals(found.getOwnerUserId())) {
                return Optional.empty();
            }
            return Optional.of(found);
        }
    }

    public void deleteConnection(IntegrationConnectionEntity conn) {
        if (conn == null || conn.getId() == null) {
            return;
        }
        synchronized (lock) {
            connections.remove(conn.getId());
        }
    }

    // ---- External Issue Mappings ----

    public ExternalIssueMappingEntity saveMapping(ExternalIssueMappingEntity mapping) {
        synchronized (lock) {
            boolean isNew = mapping.getId() == null || !mappings.containsKey(mapping.getId());
            if (isNew) {
                mapping.onCreate();
                evictOldestIfNeeded(mappings, MAX_MAPPINGS);
            }
            mappings.put(mapping.getId(), mapping);
            return mapping;
        }
    }

    public List<ExternalIssueMappingEntity> findMappingsByProjectOrderByCreatedDesc(UUID projectId) {
        synchronized (lock) {
            return mappings.values().stream()
                .filter(m -> projectId.equals(m.getProjectId()))
                .sorted(Comparator.comparing(ExternalIssueMappingEntity::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
        }
    }

    public Optional<ExternalIssueMappingEntity> findExistingMapping(
        UUID projectId,
        String provider,
        String targetKey,
        String requirementKey
    ) {
        synchronized (lock) {
            return mappings.values().stream()
                .filter(m -> projectId.equals(m.getProjectId())
                    && provider.equals(m.getProvider())
                    && targetKey.equals(m.getExternalProjectOrTeamKey())
                    && requirementKey.equals(m.getRequirementKey()))
                .findFirst();
        }
    }
}
