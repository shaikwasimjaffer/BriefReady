package com.briefready.backend.service;

import com.briefready.backend.dto.WorkspaceDtos.ProjectVersionPayload;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.MapperFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.json.JsonMapper;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import org.springframework.stereotype.Service;

/**
 * Canonical JSON serialization and SHA-256 content hashing for project version snapshots.
 */
@Service
public class PayloadSerializationService {

    private final ObjectMapper canonicalMapper;

    public PayloadSerializationService() {
        this.canonicalMapper = JsonMapper.builder()
            .findAndAddModules()
            .configure(MapperFeature.SORT_PROPERTIES_ALPHABETICALLY, true)
            .configure(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS, true)
            .build();
    }

    public String serialize(ProjectVersionPayload payload) {
        if (payload == null || payload.originalRequest() == null || payload.brief() == null) {
            throw new IllegalArgumentException("Project version payload must include originalRequest and brief.");
        }
        try {
            return canonicalMapper.writeValueAsString(payload);
        } catch (JsonProcessingException ex) {
            throw new IllegalArgumentException("Failed to serialize workspace payload.", ex);
        }
    }

    public ProjectVersionPayload deserialize(String json) {
        if (json == null || json.isBlank()) {
            throw new IllegalArgumentException("Stored version payload is empty.");
        }
        try {
            return canonicalMapper.readValue(json, ProjectVersionPayload.class);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Stored version payload is unreadable.", ex);
        }
    }

    public String sha256Hex(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashed = digest.digest((input == null ? "" : input).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashed);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable.", ex);
        }
    }
}
