package com.briefready.backend.service;

import com.briefready.backend.exception.AiAnalysisException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * Encrypts and decrypts user-supplied third-party PM integration tokens at rest using AES-256-GCM.
 */
@Service
public class IntegrationCryptoService {

    private static final int IV_LENGTH = 12;
    private static final int TAG_BITS = 128;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final SecretKey secretKey;

    public IntegrationCryptoService(
        @Value("${app.integrations.encryption-key:}") String configuredKey
    ) {
        if (configuredKey == null || configuredKey.isBlank()) {
            this.secretKey = null;
        } else {
            this.secretKey = deriveKey(configuredKey.trim());
        }
    }

    public String encrypt(String plaintext) {
        if (secretKey == null) {
            throw new AiAnalysisException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "INTEGRATION_CREDENTIAL_ENCRYPTION_KEY must be configured on the server to store external integration credentials."
            );
        }
        try {
            byte[] iv = new byte[IV_LENGTH];
            RANDOM.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, secretKey, new GCMParameterSpec(TAG_BITS, iv));
            byte[] ciphertext = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
            ByteBuffer buffer = ByteBuffer.allocate(iv.length + ciphertext.length);
            buffer.put(iv);
            buffer.put(ciphertext);
            return Base64.getEncoder().encodeToString(buffer.array());
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to encrypt integration secret.", ex);
        }
    }

    public String decrypt(String blob) {
        if (secretKey == null) {
            throw new AiAnalysisException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "INTEGRATION_CREDENTIAL_ENCRYPTION_KEY must be configured on the server to use saved integration credentials."
            );
        }
        try {
            byte[] decoded = Base64.getDecoder().decode(blob);
            if (decoded.length <= IV_LENGTH) {
                throw new IllegalArgumentException("Corrupt encrypted credential payload.");
            }
            byte[] iv = new byte[IV_LENGTH];
            byte[] ciphertext = new byte[decoded.length - IV_LENGTH];
            System.arraycopy(decoded, 0, iv, 0, IV_LENGTH);
            System.arraycopy(decoded, IV_LENGTH, ciphertext, 0, ciphertext.length);

            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, secretKey, new GCMParameterSpec(TAG_BITS, iv));
            byte[] plaintext = cipher.doFinal(ciphertext);
            return new String(plaintext, StandardCharsets.UTF_8);
        } catch (AiAnalysisException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to decrypt stored integration secret.", ex);
        }
    }

    public String maskHint(String rawSecret) {
        if (rawSecret == null || rawSecret.isBlank()) {
            return "****";
        }
        String trimmed = rawSecret.trim();
        if (trimmed.length() <= 4) {
            return "****";
        }
        return "****" + trimmed.substring(trimmed.length() - 4);
    }

    private SecretKey deriveKey(String raw) {
        try {
            byte[] decoded = null;
            try {
                byte[] b64 = Base64.getDecoder().decode(raw);
                if (b64.length == 32) {
                    decoded = b64;
                }
            } catch (IllegalArgumentException ignored) {
            }
            if (decoded == null) {
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                decoded = digest.digest(raw.getBytes(StandardCharsets.UTF_8));
            }
            return new SecretKeySpec(decoded, "AES");
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to initialize AES key.", ex);
        }
    }
}
