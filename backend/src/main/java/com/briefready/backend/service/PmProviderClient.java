package com.briefready.backend.service;

import com.briefready.backend.dto.IntegrationDtos.ConnectionTestResponse;
import com.briefready.backend.dto.IntegrationDtos.IntegrationProvider;
import com.briefready.backend.dto.IntegrationDtos.IntegrationTargetDto;
import java.util.List;

public interface PmProviderClient {

    record CreatedRemoteIssue(
        String id,
        String key,
        String url
    ) {
    }

    ConnectionTestResponse testConnection(
        IntegrationProvider provider,
        String siteUrl,
        String accountEmail,
        String secretToken
    );

    List<IntegrationTargetDto> listTargets(
        IntegrationProvider provider,
        String siteUrl,
        String accountEmail,
        String secretToken
    );

    CreatedRemoteIssue createIssue(
        IntegrationProvider provider,
        String siteUrl,
        String accountEmail,
        String secretToken,
        String targetKey,
        String issueType,
        String summary,
        String description
    );
}
