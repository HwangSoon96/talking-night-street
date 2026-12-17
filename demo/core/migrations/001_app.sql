BEGIN;
CREATE SCHEMA IF NOT EXISTS app;
CREATE TABLE IF NOT EXISTS app.spaces (
    space_id text, epoch integer CHECK (epoch > 0),
    host_token_hash text NOT NULL, invites jsonb NOT NULL DEFAULT '{}',
    PRIMARY KEY (space_id, epoch)
);
CREATE TABLE IF NOT EXISTS app.nights (
    space_id text, epoch integer, night date,
    phase text NOT NULL DEFAULT 'collecting', version bigint NOT NULL DEFAULT 1,
    demo_now timestamptz NOT NULL, confirmed_ids text[] NOT NULL DEFAULT '{}',
    stopped boolean NOT NULL DEFAULT false, rainy boolean NOT NULL DEFAULT false,
    crowd_level text NOT NULL DEFAULT '여유',
    PRIMARY KEY (space_id, epoch, night),
    FOREIGN KEY (space_id, epoch) REFERENCES app.spaces ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS app.requests (
    space_id text, epoch integer, request_id text,
    PRIMARY KEY (space_id, epoch, request_id),
    FOREIGN KEY (space_id, epoch) REFERENCES app.spaces ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS app.pledges (
    space_id text NOT NULL, epoch integer NOT NULL, night date NOT NULL,
    shop_id text, need integer NOT NULL, last_order time NOT NULL, close time NOT NULL,
    cost jsonb NOT NULL, perk text, no_show_count integer NOT NULL DEFAULT 0,
    PRIMARY KEY (space_id, epoch, night, shop_id),
    FOREIGN KEY (space_id, epoch, night) REFERENCES app.nights ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS app.agent_sessions (
    space_id text NOT NULL, epoch integer NOT NULL, night date NOT NULL,
    device_id text, role text, shop_id text, token_hash text,
    preferred_tags text[] DEFAULT '{}', rejected_kinds text[] DEFAULT '{}',
    rejected_shops text[] DEFAULT '{}', selected_shop text,
    PRIMARY KEY (space_id, epoch, night, device_id, role),
    FOREIGN KEY (space_id, epoch, night) REFERENCES app.nights ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS app.agent_events (
    space_id text NOT NULL, epoch integer NOT NULL, night date NOT NULL,
    id bigint GENERATED ALWAYS AS IDENTITY, event_type text NOT NULL,
    payload jsonb NOT NULL, created_at timestamptz DEFAULT now(), processed_at timestamptz,
    PRIMARY KEY (space_id, epoch, night, id),
    FOREIGN KEY (space_id, epoch, night) REFERENCES app.nights ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS pending_events ON app.agent_events (id) WHERE processed_at IS NULL;
CREATE TABLE IF NOT EXISTS app.agent_messages (
    space_id text NOT NULL, epoch integer NOT NULL, night date NOT NULL,
    message_id text, seq bigint GENERATED ALWAYS AS IDENTITY,
    device_id text NOT NULL, role text NOT NULL, content jsonb NOT NULL,
    PRIMARY KEY (space_id, epoch, night, message_id),
    FOREIGN KEY (space_id, epoch, night) REFERENCES app.nights ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS app.agent_actions (
    space_id text NOT NULL, epoch integer NOT NULL, night date NOT NULL,
    message_id text, action text, result jsonb,
    FOREIGN KEY (space_id, epoch, night, message_id) REFERENCES app.agent_messages ON DELETE CASCADE,
    PRIMARY KEY (space_id, epoch, night, message_id, action),
    FOREIGN KEY (space_id, epoch, night) REFERENCES app.nights ON DELETE CASCADE
);

COMMIT;
