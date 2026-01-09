-- URLs table: stores the mapping between short codes and original URLs
CREATE TABLE urls (
    id BIGSERIAL PRIMARY KEY, 
    short_code VARCHAR(10) UNIQUE NOT NULL,
    
)