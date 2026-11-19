# CivicLens Deployment & Environment Strategy

This document details the deployment topology, cloud infrastructure, environment segregation, and configuration management across all stages of CivicLens.

---

## 1. Multi-Tier Hosting Architecture

```mermaid
flowchart LR
    subgraph Vercel ["Frontend Hosting (Vercel)"]
        ProductionApp["civiclens-pcmc.vercel.app\n(Production)"]
        PreviewApp["civiclens-git-*.vercel.app\n(PR Previews)"]
    end

    subgraph Render ["Backend Hosting (Render)"]
        ProdAPI["Render Web Service\n(Node.js Production)"]
        StagingAPI["Render Staging Service\n(Optional)"]
    end

    subgraph Atlas ["Database Hosting (MongoDB Atlas)"]
        AtlasCluster[("AWS Mumbai Cluster (Shared/M0)\nReplica Set ac-y8ffblu")]
    end

    subgraph AICloud ["AI Cloud (Groq)"]
        GroqAPI["Groq Cloud API\n(LPU Vision & LLMs)"]
    end

    Vercel -->|HTTPS REST| Render
    Render -->|MongoDB Wire Protocol (TLS)| Atlas
    Render -->|HTTPS API Requests| AICloud
```

---

## 2. Environment Segregation Strategy

| Dimension | Local Development | Preview / Staging | Production |
|---|---|---|---|
| **Frontend Host** | `http://localhost:5173` | Vercel Branch Previews | `https://civiclens-pcmc.vercel.app` |
| **Backend Host** | `http://localhost:5000` | Render Staging Web Service | Render Production Web Service |
| **Database** | Local MongoDB / Dev Atlas Branch | Staging Atlas Database (`civiclens_staging`) | Production Atlas Database (`civiclens`) |
| **AI Keys** | Dev Groq API Key | Dev/Staging Groq API Key | Production Groq API Key |
| **Data Isolation** | Synthetic Mock / Seed Data | Synthetic / Pre-release Data | Real Municipal Grievances |

> [!IMPORTANT]
> **Strict Isolation Rule:** Never connect local development or PR staging builds to the production MongoDB Atlas database. Always use separate databases to prevent accidental mutation of active civic records.

---

## 3. Environment Variable Specifications

### Frontend Client (`client/`)
| Variable Name | Required In | Description | Example / Allowed Values |
|---|---|---|---|
| `VITE_API_BASE_URL` | Production / Preview | Base URL of the backend API server. If empty, Vite proxies `/api` to `http://localhost:5000`. | `https://civiclens-api.onrender.com` |

### Backend Server (`server/`)
| Variable Name | Required In | Description | Security Classification |
|---|---|---|---|
| `PORT` | All | Port on which Express listens (assigned dynamically by Render). | Standard (e.g. `5000`) |
| `NODE_ENV` | All | Application runtime environment (`development`, `production`). | Standard |
| `MONGODB_URI` | All | Full MongoDB Atlas connection URI with authentication credentials and database name. | **Critical Secret** |
| `JWT_SECRET` | All | Cryptographic secret key used for signing administrative JWT tokens. | **Critical Secret** |
| `GROQ_API_KEY` | All | API access key for Groq Cloud LPU Vision and LLM services. | **Critical Secret** |
| `ADMIN_DEFAULT_PASSWORD` | Production | Seed password for initial system administrator creation. | **Critical Secret** |
| `ADMIN_EMAIL` | Production | Primary system administrator email address. | Standard (e.g. `admin@civiclens.in`) |

---

## 4. Build & Start Commands

### Frontend (`client/`)
```bash
# Install dependencies
npm ci

# Local development server
npm run dev

# Production build
npm run build

# Preview production build locally
npm run preview
```

### Backend (`server/`)
```bash
# Install dependencies
npm ci

# Local development server (with Node.js watch mode)
npm run dev

# Production start command
npm start

# Seed demo municipal data
npm run seed
```

---

## 5. Rollback & Disaster Recovery Procedures

1. **Frontend Instant Rollback (Vercel):**
   - Navigate to **Vercel Dashboard -> CivicLens Project -> Deployments**.
   - Locate the previous known-good deployment and click **Promote to Production**. Instant switch takes <2 seconds.
2. **Backend Rollback (Render):**
   - Navigate to **Render Dashboard -> CivicLens Service -> Deploys**.
   - Select the last stable deployment and trigger **Rollback**.
3. **Database Point-in-Time Recovery (MongoDB Atlas):**
   - Ensure continuous Cloud Backups are enabled in MongoDB Atlas for the production cluster.
