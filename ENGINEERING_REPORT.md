# Engineering Justification Report
## Connect the Dots — Infrastructure Integration Challenge

---

## 1. Architecture Topology

```
CLIENT
  │  (HTTP :80)
  ▼
┌─────────────────────────────────────┐
│         NGINX  (Reverse Proxy)      │
│  / → React SPA (static files)       │
│  /api/* → Express Backend :4000     │
│  /storage/* → MinIO :9000           │
└──────┬─────────────────┬────────────┘
       │ (internal)      │ (internal)
       ▼                 ▼
 ┌──────────────┐  ┌─────────────────┐
 │ Express/Node │  │  MinIO          │
 │ :4000        │  │  :9000          │
 └──────┬───────┘  └─────────────────┘
        │ (internal)
        ▼
 ┌──────────────┐
 │  MongoDB     │
 │  :27017      │
 └──────────────┘
```

All containers reside on a single private Docker bridge network (`ctd_net`). Only port **80** is exposed to the host. No other ports are published externally.

---

## 2. Tool and Technology Choices

| Layer | Choice | Justification |
|---|---|---|
| Reverse Proxy | **Nginx 1.25-alpine** | Industry-standard, minimal footprint, native upstream keepalive, efficient static file serving, zero cost |
| Backend | **Node.js 20 + Express 4** | Lightweight, first-class Docker support, fast I/O for upload/download streams, widely known |
| Metadata DB | **MongoDB 7 (official image)** | Schema-flexible, single-node deployment is resource-efficient for hackathon scale, native health check available |
| Object Storage | **MinIO** | S3-compatible, self-hosted, integrates natively with Node.js minio SDK, no external cloud billing |
| Frontend | **React 18 + Vite** | Fast HMR in dev, optimized production bundles served as static files via Nginx |
| Containerization | **Docker Compose v3.9** | Simple declarative orchestration, no Kubernetes overhead, health-check dependencies respected |

---

## 3. Routing Decisions

### External Routing (Nginx)
- `GET /` and all non-API paths → served from `/usr/share/nginx/html` (React build). `try_files` enables client-side routing.
- `GET|POST /api/*` → proxied to `backend:4000`. Nginx strips nothing; Express handles path as-is.
- `GET /storage/*` → `rewrite` strips the `/storage` prefix, then proxies directly to `minio:9000`. This avoids exposing port 9000 externally while still allowing direct file access via signed paths.

### Internal Communication
- Backend → MongoDB: `mongoose.connect("mongodb://mongo:27017/ctd")` over the Docker bridge. No port published.
- Backend → MinIO: `new Minio.Client({ endPoint: "minio", port: 9000 })`. No port published.
- No service bypasses Nginx for external traffic.

---

## 4. Resource Allocation

| Service | CPU Limit | Memory Limit | Rationale |
|---|---|---|---|
| nginx | (none — Nginx is negligible) | — | Static proxy; near-zero overhead |
| backend | 0.5 CPU | 256 MB | Node.js single-threaded; 256 MB is ample for API traffic + file streaming |
| mongo | 0.4 CPU | 256 MB | Single-node, small dataset; mongosh ping health check is lightweight |
| minio | 0.3 CPU | 256 MB | Object store with small object uploads; embedded console disabled externally |

Total resource budget: **~1.2 CPU cores, ~768 MB RAM** across all backend containers. Well within typical hackathon/shared-VM limits.

---

## 5. Cost and Resource Optimization

1. **Alpine/minimal base images** — `nginx:1.25-alpine` and `node:20-alpine` reduce image pull size and attack surface.
2. **No redundant containers** — No Redis, no message queue, no separate cache layer. The challenge does not require them; adding them would waste resources and increase complexity.
3. **Single bridge network** — All inter-service traffic stays within the host. No network plugin overhead.
4. **minio_init sidecar pattern** — A minimal `minio/mc` container runs once to create the bucket and exits, rather than embedding bucket provisioning logic in application code or running a persistent job.
5. **Static asset serving via Nginx** — Offloads the backend from serving frontend files entirely.
6. **Keepalive upstreams** — `keepalive 16` on the backend upstream reuses TCP connections, reducing per-request handshake overhead.
7. **`npm ci --omit=dev`** — Backend Docker image contains only production dependencies, reducing final image size.

---

## 6. Trade-offs

| Decision | Trade-off |
|---|---|
| MongoDB over PostgreSQL | Chosen for schema flexibility and simpler single-node ops. SQL would be preferable for relational data at scale. |
| Single Nginx worker_processes auto | Could be set to 1 for minimal environments, but `auto` adapts to multi-core hosts without manual tuning. |
| Multer in-memory storage | Simple for small files. For large files in production, disk-based temp storage or streaming directly to MinIO would be preferred. |
| No TLS on port 80 | Appropriate for a local/hackathon environment. In production, Nginx would terminate TLS with Let's Encrypt (Certbot/ACME). |
| Docker Compose over Kubernetes | Kubernetes adds operational complexity far beyond what this challenge requires. Docker Compose is sufficient, reproducible, and portable. |

---

## 7. Failure Handling

- **Health checks**: MongoDB uses `mongosh ping`; MinIO uses `curl` health endpoint. Compose `depends_on` with `condition: service_healthy` prevents the backend from starting before its dependencies are ready.
- **Restart policies**: `unless-stopped` on all services ensures automatic recovery after crashes or host reboots.
- **Graceful 404/500 responses**: Express returns structured JSON error responses; Nginx passes error codes through cleanly.
- **Bucket pre-creation**: The `minio_init` sidecar ensures the target bucket exists before the backend attempts any uploads.

---

*Prepared for Connect the Dots — Infrastructure Integration Challenge*
