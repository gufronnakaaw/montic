ALTER TABLE "api_tokens" ADD COLUMN "tools" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

UPDATE "api_tokens" t
SET "tools" = COALESCE((
  SELECT array_agg(DISTINCT tool ORDER BY tool)
  FROM "api_token_grants" g
  CROSS JOIN LATERAL unnest(
    CASE g."resource"::text || ':' || g."access"::text
      WHEN 'metrics:read' THEN ARRAY['query', 'query_range', 'label_values']
      WHEN 'servers:read' THEN ARRAY['list_servers']
      WHEN 'targets:read' THEN ARRAY['list_targets', 'list_managed_targets']
      WHEN 'targets:write' THEN ARRAY['list_targets', 'list_managed_targets', 'add_targets', 'update_target', 'delete_target']
      WHEN 'data_sources:read' THEN ARRAY['list_data_sources', 'test_data_source']
      WHEN 'data_sources:write' THEN ARRAY['list_data_sources', 'test_data_source', 'add_data_source', 'update_data_source', 'delete_data_source']
      ELSE ARRAY[]::TEXT[]
    END
  ) AS tool
  WHERE g."token_id" = t."_id"
), ARRAY[]::TEXT[]);

DROP TABLE "api_token_grants";
DROP TYPE "token_access";
DROP TYPE "token_resource";
