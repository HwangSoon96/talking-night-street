BEGIN;
CREATE SCHEMA IF NOT EXISTS public_data;
CREATE TABLE IF NOT EXISTS public_data.ingest_manifest (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    source_id text NOT NULL, area_id text NOT NULL, observed_at timestamptz NOT NULL,
    collected_at timestamptz NOT NULL DEFAULT now(), mode text NOT NULL,
    as_of date NOT NULL, row_count bigint NOT NULL DEFAULT 0, error text
);
-- Both license feeds share seoul_licenses, distinguished by source_id.
DO $$
DECLARE dataset text;
BEGIN
    FOREACH dataset IN ARRAY ARRAY['seoul_sales_qq','seoul_stores_qq','seoul_area',
        'seoul_living_pop','seoul_stay_pop','seoul_subway','seoul_citydata',
        'seoul_events','seoul_licenses']
    LOOP
        EXECUTE format('CREATE TABLE IF NOT EXISTS public_data.%I (
            source_id text, area_id text, observed_at timestamptz, row_key text,
            collected_at timestamptz NOT NULL DEFAULT now(), mode text NOT NULL,
            payload jsonb NOT NULL,
            PRIMARY KEY (source_id, area_id, observed_at, row_key, mode)
        )', dataset);
    END LOOP;
END $$;
CREATE TABLE IF NOT EXISTS app.shop_states (
    space_id text NOT NULL, epoch integer NOT NULL, night date NOT NULL,
    shop_id text, state text NOT NULL DEFAULT 'unknown'
        CHECK (state IN ('unknown','open','full','soldout','closed','cancelled')),
    changed_at timestamptz NOT NULL, turned_away integer DEFAULT 0 CHECK (turned_away >= 0),
    PRIMARY KEY (space_id, epoch, night, shop_id),
    FOREIGN KEY (space_id, epoch, night) REFERENCES app.nights ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS app.guide_qrs (
    space_id text NOT NULL, epoch integer NOT NULL, night date NOT NULL,
    code text, shop_id text, purpose text NOT NULL,
    PRIMARY KEY (space_id, epoch, night, code),
    FOREIGN KEY (space_id, epoch, night) REFERENCES app.nights ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS app.search_logs (
    space_id text NOT NULL, epoch integer NOT NULL, night date NOT NULL,
    device_id text, kind text, result text NOT NULL, unmet boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (space_id, epoch, night, device_id, kind),
    FOREIGN KEY (space_id, epoch, night) REFERENCES app.nights ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS app.link_logs (
    space_id text NOT NULL, epoch integer NOT NULL, night date NOT NULL,
    id bigint GENERATED ALWAYS AS IDENTITY, device_id text NOT NULL,
    step text NOT NULL CHECK (step IN ('select','route','arrive')), from_code text,
    to_shop text NOT NULL, attributed_from text, created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (space_id, epoch, night, id),
    FOREIGN KEY (space_id, epoch, night) REFERENCES app.nights ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS arrival_once ON app.link_logs
    (space_id, epoch, night, device_id, to_shop) WHERE step = 'arrive';
CREATE TABLE IF NOT EXISTS app.sales_logs (
    space_id text NOT NULL, epoch integer NOT NULL, night date NOT NULL,
    shop_id text, low bigint NOT NULL CHECK (low >= 0),
    high bigint NOT NULL CHECK (high >= low), outcome text,
    PRIMARY KEY (space_id, epoch, night, shop_id),
    FOREIGN KEY (space_id, epoch, night) REFERENCES app.nights ON DELETE CASCADE
);

COMMIT;
