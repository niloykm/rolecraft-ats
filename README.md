# RoleCraft ATS

A grounded, honest full-stack job-matching and ATS-aligned resume-tailoring system built with **Next.js App Router**, **NestJS**, and a shared **TypeScript ATS engine**.

RoleCraft ATS ingests your real resume and public GitHub repositories into a **Career Evidence Graph**, searches legitimate public job boards (Remotive, Arbeitnow, Himalayas) or any pasted job description, computes transparent skill overlap, and generates ATS-clean resumes (Markdown, single-column LaTeX, Plain Text), grounded bullet rewrites, cover letters, and interview prep notes—without ever inventing fake employers, degrees, or metrics.

---

## Monorepo Architecture

```text
rolecraft-ats/
├── apps/
│   ├── api/                 # NestJS backend API (port 4000)
│   │   ├── src/health/      # GET /api/health
│   │   ├── src/profile/     # GET /api/profile, POST /api/profile/ingest
│   │   ├── src/jobs/        # GET /api/jobs/search (Remotive, Arbeitnow, Himalayas)
│   │   ├── src/resumes/     # POST /api/resumes/tailor, GET/DELETE /api/resumes/versions
│   │   └── src/storage/     # File-backed JSON store (apps/api/data/store.json)
│   └── web/                 # Next.js App Router frontend (port 3000)
│       ├── src/app/         # Evidence & Profile, Jobs, Tailor Studio, Saved Versions
│       └── src/components/  # MotionConfig, template transitions, layoutId tabs, accordions
├── packages/
│   └── shared/              # @rolecraft/shared (types, skill extractor, ATS scorer & formatters)
├── .env.example
├── DESIGN.md
└── pnpm-workspace.yaml
```

---

## Quick Start

### 1. Prerequisites
- **Node.js** `>= 20`
- **pnpm** `>= 9`

### 2. Install & Configure Environment
```bash
pnpm install
cp .env.example .env
```

Optional environment variables in `.env` (or `apps/api/.env` / `apps/web/.env.local`):
- `GEMINI_API_KEY`: Your Gemini API key from **Google AI Studio** (works with Google AI Pro developer credits). When omitted, RoleCraft ATS automatically uses its deterministic grounded tailoring engine.
- `GEMINI_MODEL`: Defaults to `gemini-2.5-flash`.
- `GITHUB_TOKEN`: Optional GitHub PAT to raise public GitHub API rate limits during repository/README ingestion.

### 3. Build & Run Locally
```bash
# Build @rolecraft/shared, NestJS API, and Next.js frontend
pnpm build

# Run API (port 4000) and Web (port 3000) in separate terminals
pnpm dev:api
pnpm dev:web
```

Or check TypeScript across all packages:
```bash
pnpm typecheck
```

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health status, Gemini & GitHub token readiness |
| `GET` | `/api/profile` | Retrieve stored Career Evidence Graph |
| `POST` | `/api/profile/ingest` | Parse resume text/LaTeX + fetch public GitHub repos & READMEs |
| `GET` | `/api/jobs/search` | Search & score live public jobs (`q`, `stack`, `remoteOnly`, `source`, `limit`) |
| `POST` | `/api/resumes/tailor` | Generate grounded ATS resume (`md`, `tex`, `txt`), bullet rewrites, cover letter & prep |
| `GET` | `/api/resumes/versions` | List saved tailored versions |
| `DELETE` | `/api/resumes/versions/:id` | Delete a saved version |

---

## Grounding & ATS Principles
1. **Strict Grounding:** Only verified skills, projects, employers, and metrics parsed from your resume and public GitHub repos appear in tailored output.
2. **ATS-Clean Single Column:** Generated Markdown, LaTeX, and Plain Text resumes use standard section headings (`Summary`, `Experience`, `Projects`, `Technical Skills`, `Education`) with zero multi-column layout traps or decorative graphics.
3. **Honest Fit Scoring:** Every job displays matched skills, adjacent skills, missing requirements, and an explicit fit percentage (`tabular-nums`).

---

## Deployment Notes
- **Frontend (`apps/web`):** Deploy to Vercel or any Node host; set `NEXT_PUBLIC_API_URL` to your deployed NestJS API URL.
- **Backend (`apps/api`):** Deploy to Render, Railway, Fly.io, or Cloud Run; set `CORS_ORIGIN`, `GEMINI_API_KEY`, and optionally `GITHUB_TOKEN`.
