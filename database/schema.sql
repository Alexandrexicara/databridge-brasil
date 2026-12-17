-- DataBridge Brasil PostgreSQL schema
-- Applied to Neon project falling-mountain-69747523 / database databridge.
-- Re-running is safe: objects use IF NOT EXISTS and seed rows use ON CONFLICT.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 email text NOT NULL UNIQUE,
 password_hash text NOT NULL,
 full_name text NOT NULL,
 email_verified_at timestamptz,
 status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','pending','suspended','deleted')),
 is_platform_admin boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS organizations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL,
 slug text NOT NULL UNIQUE,
 tax_id text,
 status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','deleted')),
 plan_code text NOT NULL DEFAULT 'starter',
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS organization_members (
 organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 role text NOT NULL CHECK (role IN ('owner','admin','operator','viewer')),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (organization_id,user_id)
);

CREATE TABLE IF NOT EXISTS user_sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE,
 expires_at timestamptz NOT NULL,
 revoked_at timestamptz,
 ip_hash text,
 user_agent text,
 created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS personal_data_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 request_type text NOT NULL CHECK (request_type IN ('access','portability','correction','deletion','revocation')),
 status text NOT NULL DEFAULT 'received' CHECK (status IN ('received','under_review','processing','completed','rejected','cancelled')),
 details jsonb NOT NULL DEFAULT '{}'::jsonb,
 created_at timestamptz NOT NULL DEFAULT now(),
 completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS connector_definitions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 key text NOT NULL UNIQUE,
 display_name text NOT NULL,
 description text,
 category text NOT NULL DEFAULT 'general',
 protocol text NOT NULL CHECK (protocol IN ('oauth2','api_key','webhook','sftp','file','native_api')),
 capabilities jsonb NOT NULL DEFAULT '[]'::jsonb,
 status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','testing','active','disabled')),
 docs_url text,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS organization_connectors (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
 connector_id uuid NOT NULL REFERENCES connector_definitions(id),
 display_name text,
 credential_ciphertext text,
 credential_key_version text,
 config jsonb NOT NULL DEFAULT '{}'::jsonb,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','connected','error','disabled')),
 last_checked_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (organization_id,connector_id)
);

CREATE TABLE IF NOT EXISTS authorization_records (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users(id),
 organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
 purpose text NOT NULL,
 source_connector_key text NOT NULL,
 destination_connector_key text NOT NULL,
 categories jsonb NOT NULL,
 legal_basis text NOT NULL DEFAULT 'consent',
 status text NOT NULL CHECK (status IN ('pending','granted','revoked','expired')),
 granted_at timestamptz,
 expires_at timestamptz,
 revoked_at timestamptz,
 evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
 created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transfer_jobs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
 requested_by uuid NOT NULL REFERENCES users(id),
 authorization_id uuid NOT NULL REFERENCES authorization_records(id),
 source_connector_key text NOT NULL,
 destination_connector_key text NOT NULL,
 transfer_mode text NOT NULL DEFAULT 'api' CHECK (transfer_mode IN ('api','webhook','file')),
 status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','validating','transferring','completed','failed','cancelled')),
 records_total integer,
 records_transferred integer NOT NULL DEFAULT 0,
 bytes_transferred bigint NOT NULL DEFAULT 0,
 error_code text,
 error_message text,
 started_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS transfer_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 transfer_id uuid NOT NULL REFERENCES transfer_jobs(id) ON DELETE CASCADE,
 item_type text NOT NULL,
 source_reference text,
 destination_reference text,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','transferred','skipped','failed')),
 error_code text,
 created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transfer_attempts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 transfer_id uuid NOT NULL REFERENCES transfer_jobs(id) ON DELETE CASCADE,
 attempt_number integer NOT NULL,
 status text NOT NULL CHECK (status IN ('started','succeeded','failed')),
 started_at timestamptz NOT NULL DEFAULT now(),
 finished_at timestamptz,
 error_code text,
 error_detail text,
 UNIQUE(transfer_id,attempt_number)
);

CREATE TABLE IF NOT EXISTS field_mappings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
 source_connector_key text NOT NULL,
 destination_connector_key text NOT NULL,
 mapping_name text NOT NULL,
 mapping jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS connector_sync_cursors (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_connector_id uuid NOT NULL REFERENCES organization_connectors(id) ON DELETE CASCADE,
 cursor_value text,
 last_synced_at timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(organization_connector_id)
);

CREATE TABLE IF NOT EXISTS api_keys (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
 name text NOT NULL,
 key_prefix text NOT NULL,
 key_hash text NOT NULL UNIQUE,
 scopes text[] NOT NULL DEFAULT ARRAY['transfers:read'],
 last_used_at timestamptz,
 expires_at timestamptz,
 revoked_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS webhook_endpoints (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
 url text NOT NULL,
 secret_hash text NOT NULL,
 events text[] NOT NULL,
 status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','disabled')),
 created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS webhook_deliveries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 endpoint_id uuid NOT NULL REFERENCES webhook_endpoints(id) ON DELETE CASCADE,
 event_type text NOT NULL,
 payload jsonb NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','delivered','failed')),
 attempts integer NOT NULL DEFAULT 0,
 next_attempt_at timestamptz,
 delivered_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subscriptions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
 plan_code text NOT NULL,
 status text NOT NULL DEFAULT 'trial' CHECK (status IN ('trial','active','past_due','cancelled')),
 provider text,
 provider_subscription_id text,
 current_period_start timestamptz,
 current_period_end timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS billing_customers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL UNIQUE REFERENCES organizations(id) ON DELETE CASCADE,
 provider text NOT NULL,
 provider_customer_id text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(provider,provider_customer_id)
);

CREATE TABLE IF NOT EXISTS usage_records (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
 metric text NOT NULL,
 quantity bigint NOT NULL DEFAULT 1 CHECK (quantity >= 0),
 period_start date NOT NULL,
 period_end date NOT NULL,
 metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
 created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
 key_hash text NOT NULL,
 request_path text NOT NULL,
 response_code integer,
 response_body jsonb,
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(organization_id,key_hash,request_path)
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE,
 expires_at timestamptz NOT NULL,
 used_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS email_verification_tokens (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE,
 expires_at timestamptz NOT NULL,
 used_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
 actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
 action text NOT NULL,
 resource_type text NOT NULL,
 resource_id uuid,
 metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
 created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_members_user ON organization_members(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user_expiry ON user_sessions(user_id,expires_at);
CREATE INDEX IF NOT EXISTS idx_auth_user_status ON authorization_records(user_id,status);
CREATE INDEX IF NOT EXISTS idx_transfers_org_created ON transfer_jobs(organization_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transfers_status_created ON transfer_jobs(status,created_at);
CREATE INDEX IF NOT EXISTS idx_audit_org_created ON audit_events(organization_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_webhook_pending ON webhook_deliveries(status,next_attempt_at);
CREATE INDEX IF NOT EXISTS idx_password_reset_expiry ON password_reset_tokens(expires_at);
CREATE INDEX IF NOT EXISTS idx_email_verification_expiry ON email_verification_tokens(expires_at);
CREATE INDEX IF NOT EXISTS idx_transfer_attempts_transfer ON transfer_attempts(transfer_id,attempt_number DESC);
CREATE INDEX IF NOT EXISTS idx_usage_org_period ON usage_records(organization_id,period_start,period_end);

INSERT INTO connector_definitions (key,display_name,description,category,protocol,capabilities,status) VALUES
('generic-rest-api','API REST genérica','Base para conectores de APIs REST com autenticação autorizada.','integration','native_api','["read","write","export","import"]'::jsonb,'planned'),
('oauth2-generic','OAuth 2.0 genérico','Base para integrações com autorização OAuth 2.0.','integration','oauth2','["authorize","read","write"]'::jsonb,'planned'),
('webhook-generic','Webhook genérico','Recebimento e envio de eventos autorizados.','integration','webhook','["events","notifications"]'::jsonb,'planned'),
('csv-json-file','CSV e JSON','Importação e exportação estruturada como alternativa compatível.','migration','file','["import","export","validate"]'::jsonb,'active')
ON CONFLICT (key) DO NOTHING;

INSERT INTO schema_migrations(version) VALUES ('001_initial_core'),('002_auth_ops_billing') ON CONFLICT (version) DO NOTHING;
