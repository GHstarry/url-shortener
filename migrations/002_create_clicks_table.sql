-- click table: stores every click event for analytics
CREATE TABLE clicks(
    id BIGSERIAL PRIMARY KEY,
    url_id BIGINT NOT NULL REFERENCES url(id) on DELETE CASCADE,
    clicked_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    -- request metadata
    ip_address INET,
    user_agent TEXT,
    referrer TEXT,

    -- parsed user agent (populated async)
    browser VARCHAR(255),
    os VARCHAR(255),
    device_type VARCHAR(20), -- 'desktop', 'mobile', 'tablet'

    -- geolocation (populated async from IP)
    country_code CHAR(2),
    city VARCHAR(255),

    -- for deduplication/bot detection
    fingerprint VARCHAR(64);
);


-- parition bymonth for efficient querying and data retention
-- (in production, use table partitioning)

-- index for aggregating clicks by URL
CREATE INDEX idx_clicks_url_id ON clicks(url_id);

-- index for time based analytics queries
CREATE INDEX idx_clicks_clicked_at ON clicks(clicked_at);

-- composite index for common analytics query pattern
CREATE INDEX idx_clicks_url_time ON clicks(url_id, clicked_at);

-- index for geographic analytics
CREATE INDEX idx_clicks_country ON clicks(country_code) WHERE country_code IS NOT NULL;
