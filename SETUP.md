# CIRCA Setup & Configuration Guide

CIRCA runs directly on **Firebase Authentication** and **Cloud Firestore** (`gen-lang-client-0933741492` / `ai-studio-2e355777-bcb6-4ee6-912a-24770a90f54c`). Custom outbound email services (Resend / SMTP / Nodemailer) have been removed.

## 1. Required Firebase Setup
1. Open Firebase Console for project `gen-lang-client-0933741492`.
2. Go to **Authentication → Sign-in method** and enable **Email/Password** (Google Sign-In is enabled automatically).
3. To establish access for the sole authorized Academy owner (`robertsanouwitonze@gmail.com`), visit `/login/academy`, enter the email, and complete **Initial Owner Setup** (or authenticate with Google). Once claimed, initial setup locks permanently.

## 2. Invitations & Onboarding
- **School approval**: Approving an application in CIRCA Academy creates the school workspace and displays a copyable owner activation link (`/accept-invite?id=...`) to share directly.
- **Staff & parent invitations**: Inviting staff or parents inside the School Owner dashboard creates a school-bound invitation link and displays it immediately; invited users also see pending invitations automatically upon signing in with that email address.

## 3. Deploying on Vercel
- `vercel.json` routes `/api/*` requests to `api/index.ts` and all frontend SPA routes to `index.html`.
- Set `SESSION_SECRET` (a random string) in **Vercel Project Settings → Environment Variables** so signed Academy sessions stay valid across serverless cold starts.
- Optionally set `ACADEMY_OWNER_EMAIL` (defaults to `robertsanouwitonze@gmail.com`).
