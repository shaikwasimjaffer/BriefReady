package com.briefready.backend.service;

import com.briefready.backend.domain.ProjectType;
import com.briefready.backend.dto.AiExtractionResult;

/**
 * Abstraction for structured requirement extraction via an external language model.
 */
public interface AiRequirementExtractor {

    AiExtractionResult extract(String rawText, ProjectType requestedProjectType);
}
