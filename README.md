# RIXA Poster Studio

**RIXA Poster Studio** is a centralized, full-stack, AI-powered college poster creation platform developed by **RIXA** for internal institutional usage. Authorized college staff, HODs, Deans, and RIXA Admins can create, customize, version, and export consistent institutional posters using predefined RIXA branding, uploaded Cloudinary media assets, structured Gemini & OpenAI layout generation with automatic fallback, and a Canva-like Fabric.js manual editor.

---

## Architecture Highlights

- **Frontend:** Next.js App Router (JavaScript / JSX), CSS Modules, custom CSS variables (`#159BD0`, `#F36C21`, `#8DBB2B`), Framer Motion, Lucide React
- **Backend:** Next.js Route Handlers (`/api/*`), Node.js, Zod validation
- **Database:** PostgreSQL + Prisma ORM (12 normalized models)
- **Authentication:** Auth.js (`next-auth`) with bcryptjs password hashing and 4 flat login roles (`STAFF`, `HOD`, `DEAN`, `ADMIN`) — no approval hierarchy
- **AI Engine:** Modular provider adapters (`/lib/ai/providers/gemini.js`, `/lib/ai/providers/openai.js`, `/lib/ai/provider-manager.js`, `/lib/ai/variation-engine.js`, `/lib/ai/poster-generator.js`) with automatic fallback, exponential backoff, Zod schema validation, and design-history anti-repetition
- **Editor & Export:** Fabric.js v7 interactive canvas, prompt-based incremental AI edits, version history snapshots, PNG / JPEG / PDF (`jsPDF`) exports
- **Media Storage:** Cloudinary server-side uploads with Sharp image optimization and SVG sanitization

---

## 1. Prerequisites

- **Node.js** `20.x` or newer (tested on Node `v25.9.0`)
- **npm** `10.x` or newer
- **PostgreSQL** `15+` (local PostgreSQL server or managed Postgres such as Neon, Supabase, or Vercel Postgres)
- **Google Gemini API key** and/or **OpenAI API key**
- **Cloudinary account** (Cloud Name, API Key, API Secret)

## 2. Node.js Installation

Download and install the LTS version of Node.js from [nodejs.org](https://nodejs.org/) and verify:

```bash
node -v
npm -v
```

## 3. Dependency Installation

```bash
npm install
```

## 4. Environment Variable Configuration

Copy `.env.example` to `.env.local` (or edit `.env.local` directly):

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/rixa_poster_studio?schema=public"

AUTH_SECRET="generate-with-openssl-rand-base64-32"
AUTH_URL="http://localhost:3000"

GEMINI_API_KEY=""
GEMINI_TEXT_MODEL="gemini-2.5-flash"

OPENAI_API_KEY=""
OPENAI_TEXT_MODEL="gpt-4o-mini"

AI_PROVIDER_ORDER="gemini,openai"
AI_PROVIDER_AUTO_FALLBACK="true"

CLOUDINARY_CLOUD_NAME=""
CLOUDINARY_API_KEY=""
CLOUDINARY_API_SECRET=""
STORAGE_PROVIDER="cloudinary"

INITIAL_ADMIN_NAME="RIXA Administrator"
INITIAL_ADMIN_EMAIL="admin@rixa.edu"
INITIAL_ADMIN_PASSWORD="ChangeMe@2026!"

NEXT_PUBLIC_APP_NAME="RIXA Poster Studio"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

> **Note:** Prisma CLI reads `.env` by default. If your `DATABASE_URL` is only in `.env.local`, either mirror `DATABASE_URL` in `.env` or run Prisma commands via `node --env-file=.env.local`.

## 5. PostgreSQL Setup

Create a PostgreSQL database named `rixa_poster_studio`:

```sql
CREATE DATABASE rixa_poster_studio;
```

Update `DATABASE_URL` in `.env.local` (and `.env` if running Prisma CLI directly) with your PostgreSQL username, password, host, and port.

## 6. Prisma Migration

Generate the Prisma client and apply schema migrations:

```bash
npx prisma generate
npx prisma migrate dev --name init
```

(Or push schema directly during rapid prototyping: `npx prisma db push`)

## 7. Database Seeding

Run the idempotent seed script to create the initial RIXA Admin account (from `INITIAL_ADMIN_*` environment variables), starter Schools, Departments, Audience Categories, dynamic Poster Purposes, Branding Configuration, and starter Templates:

```bash
npm run db:seed
```

## 8. Local Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in with your configured `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD`.

## 9. AI API Configuration

1. Obtain a **Google Gemini API Key** from Google AI Studio and set `GEMINI_API_KEY`.
2. Obtain an **OpenAI API Key** from platform.openai.com and set `OPENAI_API_KEY`.
3. Control routing order with `AI_PROVIDER_ORDER="gemini,openai"` (or `"openai,gemini"`) and fallback behavior with `AI_PROVIDER_AUTO_FALLBACK="true"`.
4. Verify live connectivity in the UI under **System Configuration** (`/admin/system`) → **Run Live Connection Tests**.

## 10. Cloudinary Configuration

1. Create a Cloudinary account and locate your **Cloud Name**, **API Key**, and **API Secret**.
2. Populate `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `.env.local`.
3. All uploads go through `/api/assets/upload` on the server (never exposing API secrets to the browser), validated by MIME type, file size, Sharp raster processing, and SVG script sanitization.

## 11. Production Deployment (Vercel)

1. Push your repository to GitHub/GitLab/Bitbucket (ensure `.env.local` is ignored via `.gitignore`).
2. Import the project in **Vercel**.
3. Set all environment variables from `.env.example` in Vercel Project Settings (`DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, AI keys, Cloudinary credentials, `INITIAL_ADMIN_*`).
4. Build command is preconfigured in `package.json` as:
   ```bash
   prisma generate && next build
   ```
5. Run `npx prisma migrate deploy` and `npm run db:seed` against your production PostgreSQL database before first login.
