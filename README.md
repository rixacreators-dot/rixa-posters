# RIXA Posters — Institutional Poster Request & Delivery Portal

**RIXA Posters** is a centralized Poster Request Management Portal connecting college departments, staff, HODs, and Deans with the RIXA design team.

**Workflow:**
Department / Staff -> Submit Poster Request -> RIXA Admin Team -> Design Poster Externally -> Upload Final Poster -> Requester Downloads Poster

---

## Architecture

- **Framework:** Next.js App Router (JavaScript / JSX), CSS Modules (`#159BD0`, `#F36C21`, `#8DBB2B`)
- **Authentication:** Auth.js (`next-auth` v5) Credentials Provider with bcrypt password hashing, per-account brute-force lockout, login rate limiting, and forced first-login password change. (Microsoft Entra ID OAuth integration is preserved behind `ENABLE_MICROSOFT_AUTH="true"` for future activation.)
- **Database:** PostgreSQL + Prisma ORM (`User`, `School`, `Department`, `PosterRequest`, `RequestAttachment`, `RequestStatusHistory`, `RequestMessage`, `RevisionRequest`, `PosterDeliverable`, `DeliverableFile`, `SystemConfiguration`, `RequestCounter`)
- **File Storage:** Cloudinary authenticated private storage (with server-side ownership-checked streaming via `/api/files/[kind]/[id]`)
- **Notifications:** Optional SMTP email updates via `nodemailer`

---

## Setup & Commands

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure `.env.local` (see `.env.example`):
   - `DATABASE_URL`
   - `AUTH_SECRET`, `AUTH_URL`
   - `ADMIN_BOOTSTRAP_USERNAME`, `ADMIN_BOOTSTRAP_PASSWORD`, `INITIAL_ADMIN_EMAIL` (one-time admin credential bootstrap if admin has no password yet)
   - `ENABLE_MICROSOFT_AUTH="false"` (set `"true"` along with `AUTH_MICROSOFT_ENTRA_ID_*` when re-enabling Microsoft login later)
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `STORAGE_PROVIDER="cloudinary"`
   - Optional `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`

3. Apply migrations and seed initial RIXA Admin:
   ```bash
   npx prisma migrate deploy
   npm run db:seed
   ```

4. Run development server or production build:
   ```bash
   npm run dev
   # or
   npm run build
   npm start
   ```

5. Run tests and linting:
   ```bash
   npm test
   npm run lint
   ```
