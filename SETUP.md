# CIRCA Setup & Configuration Guide

CIRCA (Centralized Integrated Record and Campus Administration) is connected to Firebase project `gen-lang-client-0933741492` (Firestore database `ai-studio-2e355777-bcb6-4ee6-912a-24770a90f54c`).

## 1. Required External Configuration

### A. Firebase Authentication — Enable Email/Password
Google Sign-In is provisioned automatically. To enable password authentication for **CIRCA Academy**, **School Owners**, **Staff**, and **Parents**:
1. Open the Firebase Console for project `gen-lang-client-0933741492`.
2. Go to **Authentication → Sign-in method**.
3. Enable **Email/Password**.

### B. Provision the Single Academy Owner Account
No default password is hardcoded in CIRCA. To establish access for the sole authorized Academy owner (`robertsanouwitonze@gmail.com`):
1. In Firebase Console → **Authentication → Users**, add `robertsanouwitonze@gmail.com` or send a password reset link from **CIRCA Academy Login → Set or reset password**.
2. Verify the email address so `email_verified` is `true` in Firebase Auth.

### C. Real Outbound Email Delivery (Required for Academy Verification Links)
CIRCA never simulates email delivery. Configure **one** of the following in your server environment / Secrets panel (placeholders are documented in `.env.example`):
- **Option 1 — Resend**: set `RESEND_API_KEY` and `EMAIL_FROM` (verified sender domain).
- **Option 2 — SMTP**: set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM`.

## 2. Architecture Overview
- **Frontend (`src/`)**: React 19 + TypeScript + Tailwind CSS v4 SPA with clean institutional routing (`/`, `/about`, `/contact`, `/register-school`, `/login/school`, `/login/staff`, `/login/parent`, `/login/academy`, `/verify-academy`, `/accept-invite`, `/academy`, `/dashboard`).
- **Backend (`server.ts`)**: Express server with:
  - Firebase ID token verification (`firebase-admin/auth` `verifyIdToken` — requires no IAM role).
  - Rate-limited 4-step CIRCA Academy login challenge using CSPRNG tokens stored only as SHA-256 hashes, single-use invalidation, expiry (10 min), attempt limits (5), resend cooldowns, and HMAC-signed in-memory session tokens.
  - Real email dispatch templates via Resend or Nodemailer SMTP with HTML escaping.
  - Server-side Excel student import sanitization and duplicate validation (`/api/students/validate-import`).
- **Database (`firebase-blueprint.json`, `firestore.rules`)**: Deployed zero-trust Cloud Firestore rules enforcing:
  - Default-deny catch-all.
  - Single Academy owner allowlist (`robertsanouwitonze@gmail.com` + `email_verified == true`).
  - Strict school-level data isolation keyed on `{schoolId}_{uid}` memberships.
  - Immediate database-level block when a school's status is `Suspended`.
  - Health records restricted exclusively to active `health_officer` members.
  - Discipline records restricted to active `discipline_officer` and `school_owner` members.
  - Parent queries restricted to explicitly linked `parentUid` records.
  - Immutable append-only `audit_logs`.

## 3. Production Security Checklist
Before broad institutional deployment:
1. Review and audit `firestore.rules` with your security team for school-specific policies.
2. Configure `RESEND_API_KEY` or SMTP credentials and verify real email delivery to `robertsanouwitonze@gmail.com`.
3. Enable `SESSION_SECRET` as a persistent strong secret in production deployments so active Academy sessions survive restarts.
4. Set `APP_URL` to your canonical production HTTPS domain so verification and invitation links match exactly.
5. Note on `firebase-admin`: server-side routes use `verifyIdToken` only; privileged database enforcement is executed by Firestore Security Rules on every request.
