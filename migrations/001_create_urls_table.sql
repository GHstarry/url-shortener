-- URLs table: stores the mapping between short codes and original URLs
CREATE TABLE urls (
    id BIGSERIAL PRIMARY KEY, 
    short_code VARCHAR(10) UNIQUE NOT NULL,
    original_url TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITH TIME ZONE,
    user_id UUID, -- for authenticated users
    is_active BOOLEAN DEFAULT true,
    
    -- denormalized click count for fast reads (updated periodically)
    click_count BIGINT DEFAULT 0
);

-- index for fast lookups by short_code (most common query)
CREATE INDEX idx_urls_short_code ON urls(short_code);

-- index for user's URLs
CREATE INDEX idx_urls_user_id ON urls(user_id) WHERE user_id IS NOT NULL;

-- index for expiration cleanup job
CREATE INDEX idx_urls_expires_at ON urls(expires_at) WHERE expires_at IS NOT NULL;
