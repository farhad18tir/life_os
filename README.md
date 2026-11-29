# LIFE OS — Multilingual Personal Life Management Platform

LIFE OS is a multilingual (English, German, Persian with full RTL/LTR support) personal operating system built with React, TypeScript, Tailwind CSS, Express, Drizzle ORM, and PostgreSQL 16.

## Architecture

```
Browser -> Nginx (port 80) -> LIFE OS App (port 3000) -> Drizzle ORM -> PostgreSQL 16 (internal network)
```

## Ubuntu Server Deployment (Docker)

1. Configure environment variables:
   ```bash
   cp .env.example .env
   # Set strong SQL_ADMIN_PASSWORD and APP_URL
   ```

2. Build and start the stack:
   ```bash
   docker compose up -d --build
   ```

3. Push PostgreSQL schema migrations:
   ```bash
   docker exec lifeos-app npx drizzle-kit push --config=src/db/drizzle.config.ts
   ```

## Backup & Restore

### Create Backup
```bash
chmod +x deploy/backup.sh
./deploy/backup.sh ./backups
```

### Restore Database & Uploads
```bash
cat ./backups/lifeos_db_<TIMESTAMP>.dump | docker exec -i lifeos-postgres pg_restore -U postgres -d lifeos --clean --if-exists
docker run --rm -v lifeos_uploads:/data -v "$(pwd)/backups":/backup alpine tar xzf /backup/lifeos_uploads_<TIMESTAMP>.tar.gz -C /data
```

### Zero-Data-Loss Update
```bash
git pull
docker compose build app
docker compose up -d --no-deps app
docker exec lifeos-app npx drizzle-kit push --config=src/db/drizzle.config.ts
```
