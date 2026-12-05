package com.briefready.backend.domain;

/**
 * Ambiguous or subjective phrase found in the original client request.
 */
public record VagueExpressionItem(
    String phrase,
    String whyUnclear,
    String clarificationDirection
) {
}
