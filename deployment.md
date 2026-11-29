# LIFE OS — Ubuntu Server Deployment & Operations Guide

This guide documents the complete, production-ready deployment of **LIFE OS** on an Ubuntu Server at local IP **`192.168.31.119`** (port **`3340`**) and public IP **`86.109.53.139`** using **Docker**, **Docker Compose**, **PostgreSQL 16**, and **Nginx**.

---

## 1. Network & Container Architecture

```text
Internet (86.109.53.139:3340)
        │  [Router NAT / Port Forward TCP 3340 -> 192.168.31.119:3340]
        ▼
Ubuntu Server (192.168.31.119:3340)
        │
        ▼
[lifeos-nginx]  (Port 3340 -> 80 internal)
        │
        ▼
[lifeos-app]    (Node.js + Express + React/Vite dist on port 3000)
        │       Persistent uploads volume: lifeos_uploads -> /app/uploads
        ▼
[lifeos-postgres] (PostgreSQL 16 on internal Docker bridge network only)
                   Persistent DB volume: lifeos_pgdata -> /var/lib/postgresql/data
```

### Security Boundaries
- **PostgreSQL is never exposed to the host or public internet.** It listens exclusively on the isolated `lifeos_internal` Docker bridge network.
- **Nginx** acts as the sole public ingress on port `3340`, enforcing upload size limits (`10M`) and security headers (`X-Content-Type-Options`, `Referrer-Policy`).
- **Uploaded attachments** are persisted on the named Docker volume `lifeos_uploads` (`/app/uploads`), outside the served frontend bundle (`dist/`).

---

## 2. Containerization Details

### Multi-Stage `Dockerfile`
1. **Builder stage (`node:22-alpine`)**: Installs dependencies (`npm ci || npm install`) and compiles the React + Tailwind frontend (`npm run build` -> `dist/`).
2. **Runner stage (`node:22-alpine`)**:
   - Runs as a non-root system user (`lifeos`).
   - Copies `dist/`, `server.ts`, `src/`, `firebase-applet-config.json`, `tsconfig.json`, and `node_modules/`.
   - Exposes port `3000` internally and configures a Docker `HEALTHCHECK` against `http://127.0.0.1:3000/api/health`.
   - Starts the Express production server via `npx tsx server.ts` (`NODE_ENV=production`).

### `docker-compose.yml` Services
- **`postgres`**: `postgres:16-alpine` with `pg_isready` health check and `lifeos_pgdata` volume.
- **`app`**: Waits for `postgres` to report healthy (`condition: service_healthy`), connects using the Object Method environment variables (`SQL_HOST=postgres`, `SQL_PORT=5432`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`).
- **`nginx`**: `nginx:1.27-alpine` mounting `./deploy/nginx.conf` read-only and mapping host port `3340` to container port `80`.

---

## 3. Transferring Files from Your Local Machine to `192.168.31.119`

### Step 3.1: Transfer the Project Archive (`scp`)
From your local workstation (PowerShell on Windows, or Terminal on macOS/Linux) inside the directory containing `life-os.zip`:

```bash
# Over local LAN
scp life-os.zip ubuntu@192.168.31.119:/home/ubuntu/

# Or over public IP (adjust -P if SSH uses a custom port)
scp -P 22 life-os.zip ubuntu@86.109.53.139:/home/ubuntu/
```

*(Alternative for incremental updates without re-uploading everything:)*
```bash
rsync -avz --exclude node_modules --exclude dist --exclude uploads ./ ubuntu@192.168.31.119:/opt/life-os/
```

### Step 3.2: Extract on the Ubuntu Server
Connect via SSH to `192.168.31.119`:

```bash
ssh ubuntu@192.168.31.119
```

Install archive utilities and extract to `/opt/life-os`:

```bash
sudo apt update && sudo apt install -y unzip curl ca-certificates
sudo mkdir -p /opt/life-os
sudo chown -R "$USER":"$USER" /opt/life-os
unzip ~/life-os.zip -d /opt/life-os
cd /opt/life-os
```

Verify `Dockerfile` and `docker-compose.yml` are directly inside `/opt/life-os`:
```bash
ls -la /opt/life-os
```

---

## 4. Ubuntu Server Configuration

### Step 4.1: Install Docker Engine & Docker Compose Plugin
```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"
newgrp docker

docker --version
docker compose version
```

### Step 4.2: Configure Firewall (`ufw`) & Router Port Forwarding
Allow SSH (`22/tcp`) and the application port (`3340/tcp`) on Ubuntu:

```bash
sudo ufw allow 22/tcp
sudo ufw allow 3340/tcp
sudo ufw enable
sudo ufw status
```

On your network router/firewall, create a **Port Forwarding (NAT)** rule:
- **External IP / Port**: `86.109.53.139` : `3340` (`TCP`)
- **Internal Target**: `192.168.31.119` : `3340`

### Step 4.3: Configure Port `3340` in `docker-compose.yml`
Update the `nginx` port mapping in `/opt/life-os/docker-compose.yml` from `"80:80"` to `"3340:80"`:

```bash
sed -i 's/"80:80"/"3340:80"/' /opt/life-os/docker-compose.yml
```

*(Optional TLS/HTTPS: If you later attach a domain name and TLS certificates with Certbot, place certificates in `/etc/letsencrypt`, mount them into the `nginx` container, and add a `listen 443 ssl;` block in `deploy/nginx.conf`.)*

### Step 4.4: Create `.env` Configuration
Copy `.env.example` to `.env` and fill in strong production credentials:

```bash
cp .env.example .env
nano .env
```

```env
SQL_HOST=postgres
SQL_PORT=5432
SQL_DB_NAME=lifeos
SQL_USER=postgres
SQL_PASSWORD=REPLACE_WITH_STRONG_PASSWORD
SQL_ADMIN_USER=postgres
SQL_ADMIN_PASSWORD=REPLACE_WITH_SAME_STRONG_PASSWORD

PORT=3000
NODE_ENV=production
UPLOADS_DIR=/app/uploads
APP_URL=http://86.109.53.139:3340
```

> **Firebase Authentication Note:**  
> Interactive preview mode and public portfolio pages work immediately. To enable **Google Sign-In** on the server's public address, add `86.109.53.139` (and any custom domain) under **Firebase Console → Authentication → Settings → Authorized domains**.

---

## 5. Build, Launch & Database Migration

### Step 5.1: Build and Start All Containers
```bash
cd /opt/life-os
docker compose up -d --build
```

Verify that `lifeos-postgres` reports `healthy` and `lifeos-app` and `lifeos-nginx` are `Up`:
```bash
docker compose ps
```

### Step 5.2: Push PostgreSQL Schema (Migration)
Run Drizzle Kit inside the running `lifeos-app` container to create all 25 normalized tables, indexes, and foreign keys in PostgreSQL:

```bash
docker exec lifeos-app npx drizzle-kit push --config=src/db/drizzle.config.ts
```

Verify tables were created:
```bash
docker exec lifeos-postgres psql -U postgres -d lifeos -c "\dt"
```

### Step 5.3: Verify Live Endpoints
From the server:
```bash
curl -s http://192.168.31.119:3340/api/health
```
Expected response:
```json
{"status":"ok","service":"life-os","timestamp":"..."}
```

From a browser:
- LAN access: `http://192.168.31.119:3340`
- Public IP access: `http://86.109.53.139:3340`

---

## 6. Ongoing Service Maintenance on `192.168.31.119`

### Logs & Diagnostics
```bash
# Stream application logs
docker compose logs -f app

# Stream Nginx access/error logs
docker compose logs -f nginx

# Stream PostgreSQL logs
docker compose logs -f postgres

# Inspect container resource usage
docker stats --no-stream
```

### Restarting Services
```bash
docker compose restart app nginx
```

### Automated Backups (Database + Uploaded Files)
The repository includes `deploy/backup.sh`, which dumps PostgreSQL (`pg_dump -Fc`) and archives the `lifeos_uploads` Docker volume into a timestamped directory:

```bash
cd /opt/life-os
chmod +x deploy/backup.sh
./deploy/backup.sh /opt/life-os/backups
```

To schedule a daily 03:00 AM backup via `cron`:
```bash
(crontab -l 2>/dev/null; echo "0 3 * * * cd /opt/life-os && ./deploy/backup.sh /opt/life-os/backups >> /var/log/lifeos-backup.log 2>&1") | crontab -
```

### Restoring from Backup
Replace `<TIMESTAMP>` with the backup file timestamp:
```bash
# 1. Restore PostgreSQL database
cat /opt/life-os/backups/lifeos_db_<TIMESTAMP>.dump | \
  docker exec -i lifeos-postgres pg_restore -U postgres -d lifeos --clean --if-exists

# 2. Restore uploaded files volume
docker run --rm \
  -v lifeos_uploads:/data \
  -v /opt/life-os/backups:/backup \
  alpine tar xzf /backup/lifeos_uploads_<TIMESTAMP>.tar.gz -C /data
```

### Zero-Data-Loss Application Update
Because PostgreSQL data (`lifeos_pgdata`) and uploads (`lifeos_uploads`) live in named Docker volumes, rebuilding the app container preserves all user records and files:

```bash
cd /opt/life-os
# 1. Take a safety backup first
./deploy/backup.sh /opt/life-os/backups

# 2. Extract updated source files (or git pull)
# 3. Rebuild and recreate only the app container
docker compose build app
docker compose up -d --no-deps app

# 4. Apply any new schema updates
docker exec lifeos-app npx drizzle-kit push --config=src/db/drizzle.config.ts
```
