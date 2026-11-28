-- Enable required extensions for pgvector and UUID support
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS hstore;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create vector store table matching Spring AI PgVectorStore specification (768 dimensions for Gemini gemini-embedding-001)
CREATE TABLE IF NOT EXISTS vector_store (
    id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
    content text,
    metadata json,
    embedding vector(768)
);

-- HNSW index for high-speed cosine similarity search
CREATE INDEX IF NOT EXISTS idx_vector_store_embedding
    ON vector_store USING HNSW (embedding vector_cosine_ops);

-- B-tree index on metadata indexVersionId for version-filtered retrieval and cleanup
CREATE INDEX IF NOT EXISTS idx_vector_store_metadata_version
    ON vector_store USING btree (((metadata->>'indexVersionId')::bigint));

-- B-tree index on metadata documentId for document-level chunk operations
CREATE INDEX IF NOT EXISTS idx_vector_store_metadata_doc
    ON vector_store USING btree (((metadata->>'documentId')::bigint));
