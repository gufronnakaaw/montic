-- CreateEnum
CREATE TYPE "data_source_kind" AS ENUM ('prometheus', 'alertmanager');

-- CreateEnum
CREATE TYPE "auth_type" AS ENUM ('none', 'basic', 'bearer');

-- CreateEnum
CREATE TYPE "scheme" AS ENUM ('http', 'https');

-- CreateEnum
CREATE TYPE "visualization" AS ENUM ('line', 'area', 'bar', 'stat', 'table');

-- CreateEnum
CREATE TYPE "token_scope" AS ENUM ('service_discovery');

-- CreateTable
CREATE TABLE "data_sources" (
    "_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "data_source_kind" NOT NULL DEFAULT 'prometheus',
    "url" TEXT NOT NULL,
    "auth_type" "auth_type" NOT NULL DEFAULT 'none',
    "username" TEXT,
    "secret" TEXT,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "data_sources_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "targets" (
    "_id" UUID NOT NULL,
    "data_source_id" UUID NOT NULL,
    "job" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "display_name" TEXT,
    "scheme" "scheme" NOT NULL DEFAULT 'http',
    "metrics_path" TEXT NOT NULL DEFAULT '/metrics',
    "scrape_interval" TEXT,
    "scrape_timeout" TEXT,
    "module" TEXT,
    "labels" JSONB NOT NULL DEFAULT '{}',
    "tls_skip_verify" BOOLEAN NOT NULL DEFAULT false,
    "basic_auth_username" TEXT,
    "basic_auth_password" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "targets_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "dashboards" (
    "_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "dashboards_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "panels" (
    "_id" UUID NOT NULL,
    "dashboard_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "query" TEXT NOT NULL,
    "visualization" "visualization" NOT NULL DEFAULT 'line',
    "unit" TEXT,
    "options" JSONB NOT NULL DEFAULT '{}',
    "grid_x" INTEGER NOT NULL DEFAULT 0,
    "grid_y" INTEGER NOT NULL DEFAULT 0,
    "grid_w" INTEGER NOT NULL DEFAULT 6,
    "grid_h" INTEGER NOT NULL DEFAULT 4,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "panels_pkey" PRIMARY KEY ("_id")
);

-- CreateTable
CREATE TABLE "api_tokens" (
    "_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "scope" "token_scope" NOT NULL DEFAULT 'service_discovery',
    "token_hash" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "last_used_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_tokens_pkey" PRIMARY KEY ("_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "data_sources_name_key" ON "data_sources"("name");

-- CreateIndex
CREATE INDEX "targets_job_enabled_idx" ON "targets"("job", "enabled");

-- CreateIndex
CREATE UNIQUE INDEX "targets_data_source_id_job_address_key" ON "targets"("data_source_id", "job", "address");

-- CreateIndex
CREATE UNIQUE INDEX "dashboards_slug_key" ON "dashboards"("slug");

-- CreateIndex
CREATE INDEX "dashboards_pinned_position_idx" ON "dashboards"("pinned", "position");

-- CreateIndex
CREATE INDEX "panels_dashboard_id_idx" ON "panels"("dashboard_id");

-- CreateIndex
CREATE UNIQUE INDEX "api_tokens_token_hash_key" ON "api_tokens"("token_hash");

-- AddForeignKey
ALTER TABLE "targets" ADD CONSTRAINT "targets_data_source_id_fkey" FOREIGN KEY ("data_source_id") REFERENCES "data_sources"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "panels" ADD CONSTRAINT "panels_dashboard_id_fkey" FOREIGN KEY ("dashboard_id") REFERENCES "dashboards"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
