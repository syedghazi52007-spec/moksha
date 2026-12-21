#!/usr/bin/env bash
set -euo pipefail

DB_NAME="moksha-db"
echo "1) Creating Cloudflare D1 database: $DB_NAME (skip if already exists)..."
npx wrangler d1 create "$DB_NAME" || true

echo "2) Applying db/schema.sql to remote D1 database..."
npx wrangler d1 execute "$DB_NAME" --remote --file=./db/schema.sql

echo "Done! Copy the database_id into wrangler.toml and bind DB in Cloudflare Pages."
