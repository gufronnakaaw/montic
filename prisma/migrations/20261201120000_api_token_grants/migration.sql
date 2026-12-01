-- CreateEnum
CREATE TYPE "token_resource" AS ENUM ('metrics', 'nodes', 'targets', 'data_sources');

-- CreateEnum
CREATE TYPE "token_access" AS ENUM ('read', 'write');

-- AlterEnum
ALTER TYPE "token_scope" ADD VALUE 'mcp';

-- AlterTable
ALTER TABLE "api_tokens" ADD COLUMN     "expires_at" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "api_token_grants" (
    "_id" UUID NOT NULL,
    "token_id" UUID NOT NULL,
    "resource" "token_resource" NOT NULL,
    "access" "token_access" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "api_token_grants_pkey" PRIMARY KEY ("_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "api_token_grants_token_id_resource_key" ON "api_token_grants"("token_id", "resource");

-- CreateIndex
CREATE INDEX "api_tokens_scope_idx" ON "api_tokens"("scope");

-- AddForeignKey
ALTER TABLE "api_token_grants" ADD CONSTRAINT "api_token_grants_token_id_fkey" FOREIGN KEY ("token_id") REFERENCES "api_tokens"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

