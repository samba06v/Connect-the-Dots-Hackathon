import { useState, useEffect, useRef } from "react";
import axios from "axios";
import "./App.css";

// ── Icons ───────────────────────────────────────────────────────────────────
const Icons = {
  Upload: () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
  ),
  Database: () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>
  ),
  File: () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>
  ),
  Download: () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
  ),
  Check: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
  ),
  X: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
  )
};

// ── Client ───────────────────────────────────────────────────────────────
const api = axios.create({ baseURL: "" });

function Tag({ color, children }) {
  return <span className={`tag ${color ? `tag--${color}` : ""}`}>{children}</span>;
}

// ── Health Banner ────────────────────────────────────────────────────────────
function HealthBanner() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const check = () => {
      api.get("/api/health")
        .then(r => setStatus(r.data.status === "ok"))
        .catch(() => setStatus(false))
        .finally(() => setLoading(false));
    };
    check();
    const inv = setInterval(check, 10000);
    return () => clearInterval(inv);
  }, []);

  return (
    <div className="health-banner">
      <span className="health-label">SYSTEM CLUSTER STATUS</span>
      <span className="health-value">
        {loading ? (
          <span className="blink">INITIALIZING...</span>
        ) : (
          <>
            <span className={`dot ${status ? "dot--ok" : "dot--err"}`} />
            {status ? "ALL NODES OPERATIONAL" : "FAILURE DETECTED"}
          </>
        )}
      </span>
    </div>
  );
}

// ── Metadata Section ─────────────────────────────────────────────────────────
function MetadataSection() {
  const [form, setForm] = useState({ title: "", description: "", filePath: "" });
  const [records, setRecords] = useState([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const fetchRecords = async () => {
    try {
      const { data } = await api.get("/api/metadata");
      setRecords(data);
    } catch {
      setRecords([]);
    }
  };

  useEffect(() => { fetchRecords(); }, []);

  const handleSubmit = async e => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await api.post("/api/metadata", form);
      setFeedback({ ok: true, msg: "Metadata successfully committed to MongoDB." });
      setForm({ title: "", description: "", filePath: "" });
      fetchRecords();
    } catch (err) {
      setFeedback({ ok: false, msg: err?.response?.data?.error || "Commit failed." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card" id="metadata">
      <div className="card__header">
        <Tag color="accent">POST /api/metadata</Tag>
        <h2 className="card__title">Metadata Engine</h2>
        <p className="card__sub">Synchronize asset metadata with the central distributed database.</p>
      </div>

      <form className="form" onSubmit={handleSubmit}>
        <div className="form__row">
          <label>RESOURCE TITLE</label>
          <input
            value={form.title}
            onChange={e => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Production Cluster Config"
            required
          />
        </div>
        <div className="form__row">
          <label>DESCRIPTION</label>
          <textarea
            value={form.description}
            onChange={e => setForm({ ...form, description: e.target.value })}
            placeholder="Core system specifications..."
            rows={3}
            required
          />
        </div>
        <div className="form__row">
          <label>OBJECT RESOLVER PATH</label>
          <input
            value={form.filePath}
            onChange={e => setForm({ ...form, filePath: e.target.value })}
            placeholder="/storage/ctd-files/resource_id.ext"
            required
          />
        </div>

        {feedback && (
          <div className={`feedback ${feedback.ok ? "feedback--ok" : "feedback--err"}`}>
            {feedback.ok ? <Icons.Check /> : <Icons.X />}
            <span>{feedback.msg}</span>
          </div>
        )}

        <button className="btn btn--primary" type="submit" disabled={saving}>
          {saving ? "COMMITTING..." : "COMMIT METADATA"}
          <Icons.Database />
        </button>
      </form>

      <div className="records">
        <div className="records__header">
          <Tag>GET /api/metadata</Tag>
          <span className="records__count">{records.length} ENTRIES</span>
        </div>
        <div className="records__list">
          {records.length === 0 ? (
            <p className="empty">No records found on the network.</p>
          ) : (
            records.map(r => (
              <div key={r._id} className="record">
                <div className="record__top">
                  <span className="record__title">{r.title}</span>
                  <Tag>{new Date(r.createdAt).toLocaleDateString()}</Tag>
                </div>
                <p className="record__desc">{r.description}</p>
                <code className="record__path">{r.filePath}</code>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}

// ── File Section ─────────────────────────────────────────────────────────────
function FileSection() {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [objectName, setObjectName] = useState("");
  const inputRef = useRef();

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setResult(null);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const { data } = await api.post("/api/upload-file", fd);
      setResult(data);
    } catch (err) {
      alert(err?.response?.data?.error || "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="card" id="files">
      <div className="card__header">
        <Tag color="accent2">POST /api/upload-file</Tag>
        <h2 className="card__title">Object Storage</h2>
        <p className="card__sub">High-availability S3-compatible file storage layer via MinIO.</p>
      </div>

      <div
        className={`dropzone ${file ? "dropzone--has-file" : ""}`}
        onClick={() => inputRef.current.click()}
        onDragOver={e => { e.preventDefault(); e.currentTarget.style.borderColor = "var(--accent)"; }}
        onDragLeave={e => { e.currentTarget.style.borderColor = "var(--border2)"; }}
        onDrop={e => {
          e.preventDefault();
          setFile(e.dataTransfer.files[0]);
        }}
      >
        <input
          ref={inputRef}
          type="file"
          hidden
          onChange={e => setFile(e.target.files[0])}
        />
        <div className="dropzone__content">
          <span className="dropzone__icon"><Icons.Upload /></span>
          {file ? (
            <span className="dropzone__filename">{file.name}</span>
          ) : (
            <span>DEPLOY FILE TO CLUSTER</span>
          )}
        </div>
      </div>

      {result && (
        <div className="feedback feedback--ok" style={{ marginBottom: "1.5rem" }}>
          <Icons.Check />
          <span>UPLOAD SUCCESS: {result.objectName}</span>
        </div>
      )}

      <button className="btn btn--primary" onClick={handleUpload} disabled={!file || uploading}>
        {uploading ? "UPLOADING..." : "EXECUTE UPLOAD"}
        <Icons.Upload />
      </button>

      <div className="divider"><span>RETRIEVE ASSET</span></div>
      
      <div className="form__row" style={{ marginTop: "1rem" }}>
        <label>RESOURCE ID (OBJECT NAME)</label>
        <input
          value={objectName}
          onChange={e => setObjectName(e.target.value)}
          placeholder="Enter UUID asset identifier..."
        />
      </div>
      
      <button 
        className="btn btn--secondary" 
        style={{ marginTop: "1rem", width: "100%" }}
        onClick={() => {
          if (!objectName) return;
          window.location.href = `/api/get-file?objectName=${objectName}`;
        }}
      >
        DOWNLOAD FROM CLUSTER
        <Icons.Download />
      </button>
    </section>
  );
}

// ── Architecture Diagram (ASCII) ──────────────────────────────────────────────
function ArchDiagram() {
  const diagram = `
  CLIENT
    │
    ▼
  ┌──────────────────────────────┐
  │   NGINX  (port 80)           │  ◄── Reverse Proxy
  │  /       → React UI          │
  │  /api/*  → Backend :4000     │
  │  /storage/* → MinIO :9000    │
  └──────┬──────────┬────────────┘
         │          │
         ▼          ▼
   ┌──────────┐ ┌──────────────┐
   │ Express  │ │   MinIO      │
   │ :4000    │ │   :9000      │
   └────┬─────┘ └──────────────┘
        │
        ▼
   ┌──────────┐
   │ MongoDB  │
   │ :27017   │
   └──────────┘
`.trim();

  return (
    <section className="card card--arch">
      <div className="card__header">
        <Tag>INFRASTRUCTURE</Tag>
        <h2 className="card__title">System Architecture</h2>
        <p className="card__sub">Distributed service topology and traffic routing map.</p>
      </div>
      <pre className="arch-diagram">{diagram}</pre>
    </section>
  );
}

// ── App ─────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <div className="app">
      <div className="scanlines" aria-hidden="true" />
      
      <header className="header">
        <div className="header__inner">
          <div className="header__brand">
            <div className="header__logo-box">
              <span className="header__dot" />
              <span className="header__dot" />
              <span className="header__dot" />
            </div>
            <span className="header__title">CONNECT THE DOTS</span>
            <span className="header__version">NODE_STATION_v2.0</span>
          </div>
          <nav className="header__nav">
            <a href="#metadata">METADATA</a>
            <a href="#files">STORAGE</a>
          </nav>
        </div>
        <HealthBanner />
      </header>

      <main className="main">
        <div className="hero">
          <p className="hero__eyebrow">Infrastructure Integration Challenge</p>
          <h1 className="hero__title">
            <span>Infrastructure</span>
            <span className="hero__accent">Unified.</span>
          </h1>
          <p className="hero__sub">
            Nginx → Express → MongoDB + MinIO — all in one cohesive system.
          </p>
        </div>

        <div className="grid" id="metadata">
          <MetadataSection />
        </div>

        <div className="grid" id="files">
          <FileSection />
        </div>

        <div className="grid" id="arch">
          <ArchDiagram />
        </div>
      </main>

      <footer className="footer">
        <span>Connect the Dots — Infrastructure Integration Challenge</span>
        <span className="footer__stack">Nginx · Express · MongoDB · MinIO · React</span>
      </footer>
    </div>
  );
}
