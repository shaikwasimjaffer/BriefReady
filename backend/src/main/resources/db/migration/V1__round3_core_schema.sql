CREATE TABLE users (
    id UUID PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    role VARCHAR(40) NOT NULL DEFAULT 'USER',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE projects (
    id UUID PRIMARY KEY,
    owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    client_name VARCHAR(160),
    description TEXT,
    status VARCHAR(40) NOT NULL DEFAULT 'ACTIVE',
    project_type VARCHAR(40),
    current_version_number INTEGER NOT NULL DEFAULT 0,
    is_demo_seed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_projects_owner_updated ON projects(owner_user_id, updated_at DESC);

CREATE TABLE project_versions (
    id UUID PRIMARY KEY,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    raw_client_request TEXT NOT NULL,
    project_type VARCHAR(40),
    resolved_project_type VARCHAR(120),
    analysis_payload_json JSONB NOT NULL,
    content_hash VARCHAR(64) NOT NULL,
    change_summary VARCHAR(255) NOT NULL,
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_project_versions_number UNIQUE (project_id, version_number)
);

CREATE INDEX idx_project_versions_lookup ON project_versions(project_id, version_number DESC);

CREATE TABLE client_reviews (
    id UUID PRIMARY KEY,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    project_version_id UUID NOT NULL REFERENCES project_versions(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    label VARCHAR(120),
    allow_comments BOOLEAN NOT NULL DEFAULT TRUE,
    allow_requirement_decisions BOOLEAN NOT NULL DEFAULT TRUE,
    allow_question_answers BOOLEAN NOT NULL DEFAULT TRUE,
    show_internal_notes BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_accessed_at TIMESTAMPTZ
);

CREATE INDEX idx_client_reviews_project ON client_reviews(project_id, created_at DESC);

CREATE TABLE requirement_approvals (
    id UUID PRIMARY KEY,
    client_review_id UUID NOT NULL REFERENCES client_reviews(id) ON DELETE CASCADE,
    project_version_id UUID NOT NULL REFERENCES project_versions(id) ON DELETE CASCADE,
    requirement_key VARCHAR(128) NOT NULL,
    requirement_text TEXT NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'PENDING_REVIEW',
    decision_note TEXT,
    actor_name VARCHAR(120),
    decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_review_req_approval UNIQUE (client_review_id, requirement_key)
);

CREATE TABLE clarification_responses (
    id UUID PRIMARY KEY,
    client_review_id UUID NOT NULL REFERENCES client_reviews(id) ON DELETE CASCADE,
    project_version_id UUID NOT NULL REFERENCES project_versions(id) ON DELETE CASCADE,
    question_id VARCHAR(64) NOT NULL,
    question_text TEXT NOT NULL,
    answer_text TEXT NOT NULL,
    responder_name VARCHAR(120) NOT NULL,
    responded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_review_question_answer UNIQUE (client_review_id, question_id)
);

CREATE TABLE review_comments (
    id UUID PRIMARY KEY,
    client_review_id UUID NOT NULL REFERENCES client_reviews(id) ON DELETE CASCADE,
    project_version_id UUID NOT NULL REFERENCES project_versions(id) ON DELETE CASCADE,
    requirement_key VARCHAR(128),
    question_id VARCHAR(64),
    author_type VARCHAR(20) NOT NULL,
    author_name VARCHAR(120) NOT NULL,
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_review_comments_review_created ON review_comments(client_review_id, created_at ASC);

CREATE TABLE integration_connections (
    id UUID PRIMARY KEY,
    owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider VARCHAR(20) NOT NULL,
    display_name VARCHAR(120) NOT NULL,
    site_url VARCHAR(255),
    account_email VARCHAR(255),
    encrypted_secret_blob TEXT NOT NULL,
    secret_hint VARCHAR(32),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_integration_connections_owner ON integration_connections(owner_user_id, provider);

CREATE TABLE external_issue_mappings (
    id UUID PRIMARY KEY,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    project_version_id UUID NOT NULL REFERENCES project_versions(id) ON DELETE CASCADE,
    integration_connection_id UUID NOT NULL REFERENCES integration_connections(id) ON DELETE CASCADE,
    provider VARCHAR(20) NOT NULL,
    requirement_key VARCHAR(128) NOT NULL,
    external_project_or_team_key VARCHAR(80) NOT NULL,
    external_issue_id VARCHAR(120) NOT NULL,
    external_issue_key VARCHAR(80) NOT NULL,
    external_issue_url VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_ext_issue_mapping UNIQUE (project_id, provider, external_project_or_team_key, requirement_key)
);
