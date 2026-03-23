# Connect the Dots — Infrastructure Integration Challenge

> Nginx · Express · MongoDB · MinIO · React — unified in one Docker Compose stack.

---

## Table of Contents
1. [Project Overview](#project-overview)
2. [Architecture](#architecture)
3. [Prerequisites](#prerequisites)
4. [Quick Start](#quick-start)
5. [Step-by-Step Setup](#step-by-step-setup)
6. [Routes & Endpoints](#routes--endpoints)
7. [Running & Testing](#running--testing)
8. [Environment Variables](#environment-variables)
9. [Project Structure](#project-structure)
10. [Assumptions](#assumptions)

---

## Project Overview

This project integrates five independent services into a single production-ready system:

| Service | Role | Technology |
|---|---|---|
| Reverse Proxy | Central traffic gateway | Nginx 1.25 |
| Backend API | Business logic + routing | Node.js 20 + Express 4 |
| Metadata Store | Structured data persistence | MongoDB 7 |
| Object Storage | File upload / retrieval | MinIO |
| Frontend UI | User interface | React 18 + Vite |

All traffic enters through **port 80** on Nginx. No other ports are exposed externally.

---

## Architecture

```
CLIENT (browser / test runner)
  │
  │  HTTP :80
  ▼
┌──────────────────────────────────────┐
│           NGINX (Reverse Proxy)      │
│                                      │
│  /          → React SPA (static)     │
│  /api/*     → Express Backend :4000  │
│  /storage/* → MinIO :9000            │
└──────────────┬───────────┬───────────┘
               │           │
         (internal)   (internal)
               │           │
     ┌─────────▼──┐   ┌────▼──────────┐
     │  Express   │   │     MinIO     │
     │  :4000     │   │     :9000     │
     └─────┬──────┘   └───────────────┘
           │
     (internal)
           │
     ┌─────▼──────┐
     │  MongoDB   │
     │  :27017    │
     └────────────┘
```

**Key design decisions:**
- Single entry point (Nginx on port 80) — no services exposed directly
- Backend and MongoDB communicate over the private Docker bridge
- MinIO is accessible via `/storage/*` through Nginx, keeping port 9000 internal
- The React build is served as static files by Nginx — no Node.js involved in serving the UI

---

## Prerequisites

| Tool | Minimum Version |
|---|---|
| Docker | 24.x |
| Docker Compose | v2.x (`docker compose`) |
| Node.js *(for frontend build only)* | 20.x |
| npm | 9.x |

---

## Quick Start

```bash
# 1. Clone the repository
git clone <your-repo-url>
cd connect-the-dots

# 2. Set up environment
cp .env.example .env
# Edit .env if you want custom credentials (defaults work out of the box)

# 3. Build the React frontend
cd frontend
npm install
npm run build
cd ..

# 4. Launch all services
docker compose up --build -d

# 5. Verify everything is running
curl http://localhost/api/health
# → {"status":"ok"}

# 6. Open the UI
open http://localhost
```

---

## Step-by-Step Setup

### Step 1 — Clone & configure

```bash
git clone <your-repo-url>
cd connect-the-dots
cp .env.example .env
```

Open `.env` and review the values. The defaults work for local development:

```env
MINIO_ACCESS_KEY=ctd_access_key
MINIO_SECRET_KEY=ctd_secret_key_change_me
MINIO_BUCKET=ctd-files
```

### Step 2 — Build the frontend

The React app must be compiled to static files before starting Docker. Nginx serves these files directly.

```bash
cd frontend
npm install
npm run build   # outputs to frontend/dist/
cd ..
```

### Step 3 — Start all services

```bash
docker compose up --build -d
```

Docker Compose will:
1. Build the Express backend image
2. Pull MongoDB, MinIO, and Nginx images
3. Start services in dependency order (MongoDB and MinIO must be healthy before the backend starts)
4. Run `minio_init` to create the storage bucket
5. Start Nginx last, mounting the React build as static files

### Step 4 — Check service health

```bash
# All containers should show "Up" or "Up (healthy)"
docker compose ps

# Test the health endpoint
curl http://localhost/api/health
```

### Step 5 — Tear down

```bash
docker compose down            # stop containers (data volumes preserved)
docker compose down -v         # stop + remove volumes (full reset)
```

---

## Routes & Endpoints

All routes are accessible via `http://localhost` (port 80).

### Health
| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Returns `{"status":"ok"}` |

### Metadata
| Method | Path | Body / Query | Description |
|---|---|---|---|
| POST | `/api/metadata` | JSON: `{title, description, filePath}` | Store metadata in MongoDB |
| GET | `/api/metadata` | — | Retrieve all stored metadata |

**POST /api/metadata — example:**
```bash
curl -X POST http://localhost/api/metadata \
  -H "Content-Type: application/json" \
  -d '{"title":"My File","description":"A test upload","filePath":"/storage/ctd-files/test.txt"}'
```

**GET /api/metadata — example:**
```bash
curl http://localhost/api/metadata
```

### File Storage
| Method | Path | Description |
|---|---|---|
| POST | `/api/upload-file` | Upload a file (multipart/form-data, field name: `file`) |
| GET | `/api/get-file?objectName=<name>` | Download a file by its object name |

**POST /api/upload-file — example:**
```bash
curl -X POST http://localhost/api/upload-file \
  -F "file=@/path/to/your/file.txt"
```

Response:
```json
{
  "message": "File uploaded successfully",
  "objectName": "550e8400-e29b-41d4-a716-446655440000.txt",
  "filePath": "/storage/ctd-files/550e8400-e29b-41d4-a716-446655440000.txt",
  "size": 1024,
  "mimetype": "text/plain"
}
```

**GET /api/get-file — example:**
```bash
curl "http://localhost/api/get-file?objectName=550e8400-e29b-41d4-a716-446655440000.txt" \
  --output downloaded_file.txt
```

### Storage (direct MinIO access via proxy)
| Path | Description |
|---|---|
| `/storage/*` | Proxied directly to MinIO. Public bucket objects are accessible here. |

### UI
| Path | Description |
|---|---|
| `/` | React SPA (served by Nginx as static files) |

---

## Running & Testing

### Manual end-to-end test

```bash
# 1. Health check
curl http://localhost/api/health

# 2. Upload a file
curl -X POST http://localhost/api/upload-file -F "file=@README.md"
# Copy the objectName from the response

# 3. Store metadata referencing the uploaded file
curl -X POST http://localhost/api/metadata \
  -H "Content-Type: application/json" \
  -d '{"title":"README","description":"Project readme file","filePath":"/storage/ctd-files/<objectName>"}'

# 4. Retrieve metadata
curl http://localhost/api/metadata

# 5. Download the file
curl "http://localhost/api/get-file?objectName=<objectName>" --output test_download.md
```

### Viewing logs

```bash
docker compose logs -f            # all services
docker compose logs -f backend    # backend only
docker compose logs -f nginx      # nginx access/error logs
```

---

## Environment Variables

Copy `.env.example` to `.env` before running.

| Variable | Default | Description |
|---|---|---|
| `MINIO_ACCESS_KEY` | `ctd_access_key` | MinIO root user (access key) |
| `MINIO_SECRET_KEY` | `ctd_secret_key_change_me` | MinIO root password (secret key) |
| `MINIO_BUCKET` | `ctd-files` | Bucket name for file uploads |
| `PORT` | `4000` | Express backend port (internal) |
| `NODE_ENV` | `production` | Node environment |

> **Do not commit `.env` with real credentials.** The `.env.example` file is safe to commit.

---

## Project Structure

```
connect-the-dots/
├── docker-compose.yml          # Service orchestration
├── .env.example                # Environment variable template
├── README.md                   # This file
├── ENGINEERING_REPORT.md       # Architecture justification
│
├── nginx/
│   └── nginx.conf              # Reverse proxy configuration
│
├── backend/
│   ├── Dockerfile              # Node.js 20 Alpine image
│   ├── package.json
│   └── src/
│       ├── index.js            # Express app entry point
│       ├── routes/
│       │   ├── health.js       # GET /api/health
│       │   ├── metadata.js     # POST/GET /api/metadata
│       │   └── file.js         # POST /api/upload-file, GET /api/get-file
│       ├── models/
│       │   └── Metadata.js     # Mongoose schema
│       └── lib/
│           └── minio.js        # MinIO client singleton
│
└── frontend/
    ├── index.html
    ├── vite.config.js
    ├── package.json
    └── src/
        ├── main.jsx
        ├── App.jsx             # Full UI — metadata + file sections
        ├── App.css
        └── index.css
```

---

## Assumptions

1. The system runs on a single host. No multi-node clustering is implemented.
2. The frontend is compiled locally before `docker compose up`. Nginx serves the pre-built static files.
3. MongoDB runs without authentication (internal-only; not exposed externally).
4. MinIO runs in single-node mode. Distributed mode is not required at this scale.
5. No TLS is configured. In production, Nginx would terminate HTTPS using Let's Encrypt.
6. Files up to 50 MB are supported. Multer memory storage is used for simplicity; large-file production systems would use streaming or disk-based temp files.
7. All containers use `restart: unless-stopped` to handle unexpected crashes gracefully.
