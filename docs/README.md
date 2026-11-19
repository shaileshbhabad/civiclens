# CivicLens Technical Documentation Suite

Welcome to the comprehensive technical documentation for **CivicLens** (AI-Powered Municipal Grievance Redressal & Resolution Verification Platform).

This documentation suite documents the **actual existing implementation**, architectural specifications, database schemas, API contracts, AI pipelines, deployment topologies, performance guidelines, security standards, and testing strategies.

---

## Documentation Index

| Document | Description |
|---|---|
| [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) | High-level system overview, problem statement, municipal alignment (PCMC Ward 20), and core capabilities. |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Complete end-to-end full-stack architecture, tier interactions, data flow diagrams, and component topology. |
| [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) | MongoDB Atlas collections, Mongoose schema definitions, field data types, compound indexes, and GeoJSON 2dsphere specs. |
| [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) | Complete REST API reference, endpoints, request/response envelopes, query parameters, and error codes. |
| [AI_PIPELINE.md](./AI_PIPELINE.md) | Dual-tier AI pipeline: Groq Cloud LPU Multimodal Vision (`qwen/qwen3.8-27b`), local PyTorch `MobileNetV3`, voice processing, and resolution verification forensics. |
| [DEPLOYMENT.md](./DEPLOYMENT.md) | Hosting infrastructure (Vercel, Render, MongoDB Atlas), environment variable specifications, build commands, and rollback procedures. |
| [PERFORMANCE_GUIDELINES.md](./PERFORMANCE_GUIDELINES.md) | Frontend bundle optimization, React rendering lifecycle, MongoDB aggregation pipelines, and inference acceleration standards. |
| [SECURITY_GUIDELINES.md](./SECURITY_GUIDELINES.md) | Backend JWT authentication, role-based access control (RBAC), rate limiting, payload protection, input sanitization, and secret hygiene. |
| [TESTING_STRATEGY.md](./TESTING_STRATEGY.md) | Comprehensive testing matrix: linting, static analysis, unit testing, integration tests, and non-destructive regression verification. |
| [ENGINEERING_ROADMAP.md](./ENGINEERING_ROADMAP.md) | Master phased optimization roadmap (Phases 0 through 5) with priority, risk analysis, complexity, and file modification inventory. |

---

## Target Audience & Operational Guidelines
- **AI Agents & Subagents:** Consult [AGENTS.md](../AGENTS.md) at the repository root and domain-specific workspace rules in `.agents/rules/` before modifying code.
- **Human Engineers:** Review [ARCHITECTURE.md](./ARCHITECTURE.md) and [ENGINEERING_ROADMAP.md](./ENGINEERING_ROADMAP.md) before implementing major features or schema changes.
