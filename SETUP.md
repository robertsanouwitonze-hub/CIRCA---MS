# CIRCA-Management System Setup & Configuration Guide

CIRCA runs on **Firebase Authentication**, **Cloud Firestore** (`gen-lang-client-0933741492` / `ai-studio-2e355777-bcb6-4ee6-912a-24770a90f54c`), and **Brevo** for outbound emails (Resend is no longer used).

## 1. Required Firebase Setup
1. Open Firebase Console for project `gen-lang-client-0933741492`.
2. Go to **Authentication → Sign-in method** and enable **Email/Password** (Google Sign-In is enabled automatically).
3. To establish access for the sole authorized Academy owner (`robertsanouwitonze@gmail.com`), visit `/login/academy`, enter the email, and complete **Initial Owner Setup** (or authenticate with Google). Once claimed, initial setup locks permanently.

## 2. Brevo Email Setup (Choose One)
Add these variables in **AI Studio Secrets** and **Vercel Project Settings → Environment Variables**:

### Option A — Brevo REST API (Recommended for Vercel)
| Environment variable | Value |
| --- | --- |
| `BREVO_API_KEY` | Your Brevo API key (`xkeysib-...`) |
| `EMAIL_FROM` | A verified sender email address in Brevo |
| `BREVO_SENDER_NAME` | Optional — defaults to `CIRCA-Management System` |

### Option B — Brevo SMTP Fallback
| Environment variable | Value |
| --- | --- |
| `SMTP_HOST` | `smtp-relay.brevo.com` |
| `SMTP_PORT` | `587` |
| `SMTP_SECURE` | `false` |
| `SMTP_USER` | Your Brevo SMTP login |
| `SMTP_PASS` | Your Brevo SMTP key (`xsmtpsib-...`) |
| `EMAIL_FROM` | Optional — verified sender address in Brevo (defaults to `SMTP_USER`) |

If Brevo credentials are not configured yet, school approvals and staff invitations still save cleanly to Firestore and display copyable activation links without claiming an email was sent.

## 3. Deploying on Vercel
- `vercel.json` routes `/api/*` requests to `api/index.ts` and all frontend SPA routes to `index.html`.
- Set `SESSION_SECRET` (a random string) in **Vercel Project Settings → Environment Variables** so signed Academy sessions stay valid across serverless cold starts.
- Optionally set `ACADEMY_OWNER_EMAIL` (defaults to `robertsanouwitonze@gmail.com`).
