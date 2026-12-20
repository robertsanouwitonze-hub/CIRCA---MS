import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response, type NextFunction } from 'express';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load public Firebase config (no secrets) to verify Firebase ID tokens
let firebaseProjectId = 'gen-lang-client-0933741492';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const altCfgPath = path.resolve(__dirname, '..', 'firebase-applet-config.json');
  const target = fs.existsSync(cfgPath) ? cfgPath : fs.existsSync(altCfgPath) ? altCfgPath : null;
  if (target) {
    const parsed = JSON.parse(fs.readFileSync(target, 'utf8'));
    if (parsed.projectId) firebaseProjectId = parsed.projectId;
  }
} catch {
  // Fallback stays on configured project ID
}

// Initialize firebase-admin ONLY for verifyIdToken (requires no IAM role)
const adminApp = getApps().length ? getApp() : initializeApp({ projectId: firebaseProjectId });
const adminAuth = getAuth(adminApp);

const ACADEMY_OWNER_EMAIL = (process.env.ACADEMY_OWNER_EMAIL || 'robertsanouwitonze@gmail.com')
  .trim()
  .toLowerCase();

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const APP_URL = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
const EMAIL_FROM = (process.env.EMAIL_FROM || 'CIRCA Platform <noreply@circa.rw>').trim();

// --- Security Helpers ---
function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

function isEmailProviderConfigured(): 'resend' | 'smtp' | 'unconfigured' {
  if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 5) {
    return 'resend';
  }
  if (
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS
  ) {
    return 'smtp';
  }
  return 'unconfigured';
}

function wrapCircaEmail(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /></head>
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
      <div style="background:#0f172a;padding:20px 28px;color:#ffffff;">
        <div style="font-size:18px;font-weight:700;letter-spacing:0.04em;">CIRCA</div>
        <div style="font-size:12px;color:#bae6fd;margin-top:2px;">Centralized Integrated Record and Campus Administration</div>
      </div>
      <div style="padding:28px;">
        <h1 style="font-size:18px;font-weight:600;margin:0 0 16px 0;color:#0f172a;">${escapeHtml(title)}</h1>
        <div style="font-size:14px;line-height:1.6;color:#334155;">${bodyHtml}</div>
      </div>
      <div style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
        This is an automated security and administrative message from CIRCA. Do not reply directly to this address.
      </div>
    </div>
  </body>
</html>`;
}

interface EmailSendResult {
  status: 'sent' | 'unconfigured' | 'failed';
  provider: 'resend' | 'smtp' | 'unconfigured';
  messageId?: string;
  error?: string;
}

async function sendRealEmail(
  to: string,
  subject: string,
  html: string,
  text: string
): Promise<EmailSendResult> {
  const provider = isEmailProviderConfigured();
  if (provider === 'unconfigured') {
    return {
      status: 'unconfigured',
      provider: 'unconfigured',
      error:
        'No email delivery provider is configured. Set RESEND_API_KEY (and EMAIL_FROM) or SMTP_HOST/SMTP_USER/SMTP_PASS in server secrets to enable live email delivery.',
    };
  }

  if (provider === 'resend') {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: EMAIL_FROM,
          to: [to],
          subject,
          html,
          text,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
      if (!response.ok || !payload.id) {
        return {
          status: 'failed',
          provider: 'resend',
          error: payload.message || `Email provider returned HTTP ${response.status}.`,
        };
      }
      return { status: 'sent', provider: 'resend', messageId: payload.id };
    } catch (err) {
      return {
        status: 'failed',
        provider: 'resend',
        error: err instanceof Error ? err.message : 'Unable to reach Resend API.',
      };
    }
  }

  // SMTP via Nodemailer
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    const info = await transporter.sendMail({
      from: EMAIL_FROM,
      to,
      subject,
      html,
      text,
    });
    if (!info.messageId) {
      return { status: 'failed', provider: 'smtp', error: 'SMTP server did not confirm a message ID.' };
    }
    return { status: 'sent', provider: 'smtp', messageId: info.messageId };
  } catch (err) {
    return {
      status: 'failed',
      provider: 'smtp',
      error: err instanceof Error ? err.message : 'SMTP delivery failed.',
    };
  }
}

// --- Rate Limiter (In-Memory Sliding Window) ---
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

// --- Academy Login Challenge & Revocable Session Store ---
interface AcademyChallenge {
  id: string;
  uid: string;
  email: string;
  tokenHash: string;
  expiresAt: number;
  used: boolean;
  attemptsLeft: number;
  createdAt: number;
}

const academyChallenges = new Map<string, AcademyChallenge>();
const challengeResendHistory = new Map<string, number[]>();
const revokedSessionIds = new Set<string>();

function createSignedAcademySession(uid: string, email: string): { token: string; expiresAt: number } {
  const jti = crypto.randomBytes(16).toString('hex');
  const expiresAt = Date.now() + 2 * 60 * 60 * 1000; // 2 hours
  const payload = Buffer.from(
    JSON.stringify({ jti, uid, email, role: 'academy_owner', exp: expiresAt })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function verifySignedAcademySession(
  token: string,
  expectedUid: string,
  expectedEmail: string
): { valid: boolean; jti?: string; expiresAt?: number } {
  if (!token || !token.includes('.')) return { valid: false };
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false };
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      jti: string;
      uid: string;
      email: string;
      role: string;
      exp: number;
    };
    if (
      parsed.role !== 'academy_owner' ||
      parsed.exp < Date.now() ||
      revokedSessionIds.has(parsed.jti) ||
      parsed.uid !== expectedUid ||
      parsed.email.toLowerCase() !== expectedEmail.toLowerCase()
    ) {
      return { valid: false };
    }
    return { valid: true, jti: parsed.jti, expiresAt: parsed.exp };
  } catch {
    return { valid: false };
  }
}

// --- Auth Middleware (verifies real Firebase ID token with zero IAM) ---
interface AuthenticatedRequest extends Request {
  authUser?: {
    uid: string;
    email: string;
    emailVerified: boolean;
  };
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication token is required.' });
    return;
  }
  const idToken = header.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Authentication token is empty.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.authUser = {
      uid: decoded.uid,
      email: (decoded.email || '').toLowerCase(),
      emailVerified: Boolean(decoded.email_verified),
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

function getSafeRequestOrigin(req: Request): string {
  if (APP_URL) return APP_URL;
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000';
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const cleanHost = Array.isArray(host) ? host[0] : host;
  const cleanProto = Array.isArray(proto) ? proto[0] : proto;
  return `${cleanProto}://${cleanHost}`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // --- Public System Status (No secrets exposed) ---
  app.get('/api/system/status', (_req: Request, res: Response) => {
    const emailProvider = isEmailProviderConfigured();
    res.json({
      emailConfigured: emailProvider !== 'unconfigured',
      emailProvider,
      academyOwnerConfigured: Boolean(ACADEMY_OWNER_EMAIL),
      publicRegistrationEnabled: process.env.PUBLIC_SCHOOL_REGISTRATION_ENABLED !== 'false',
      appUrlConfigured: Boolean(APP_URL),
      firebaseProjectId,
    });
  });

  // --- CIRCA Academy Step 1: Email Authorization Check ---
  app.post('/api/academy/login/check-email', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`academy_email_${ip}`, 12, 15 * 60 * 1000)) {
      res.status(429).json({
        authorized: false,
        error: 'Too many attempts. Please wait 15 minutes before trying again.',
      });
      return;
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email || !email.includes('@') || email.length > 160) {
      res.status(400).json({ authorized: false, error: 'Enter a valid email address.' });
      return;
    }

    if (email !== ACADEMY_OWNER_EMAIL) {
      // Generic denial message
      res.status(403).json({
        authorized: false,
        error: 'Access denied. This email address is not authorized for CIRCA Academy ownership.',
      });
      return;
    }

    res.json({ authorized: true });
  });

  // --- CIRCA Academy Step 2: Create Verified Session directly after Firebase Auth ---
  app.post(
    '/api/academy/login/session',
    requireFirebaseAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const user = req.authUser!;
      if (user.email !== ACADEMY_OWNER_EMAIL) {
        res.status(403).json({ error: 'Access denied. Unauthorized account.' });
        return;
      }
      const session = createSignedAcademySession(user.uid, user.email);
      res.json({
        authenticated: true,
        academySessionToken: session.token,
        expiresAt: session.expiresAt,
      });
    }
  );

  // --- CIRCA Academy Step 3 (Optional): Create Single-Use Email Verification Challenge ---
  app.post(
    '/api/academy/login/challenge',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const user = req.authUser!;
      if (user.email !== ACADEMY_OWNER_EMAIL) {
        res.status(403).json({ error: 'Access denied. Unauthorized account.' });
        return;
      }

      const now = Date.now();
      const history = (challengeResendHistory.get(user.uid) || []).filter(
        (ts) => now - ts < 30 * 60 * 1000
      );
      if (history.length > 0 && now - history[history.length - 1] < 30 * 1000) {
        res.status(429).json({
          error: 'Please wait 30 seconds before requesting another verification link.',
        });
        return;
      }
      if (history.length >= 5) {
        res.status(429).json({
          error: 'Maximum verification link resend limit reached. Try again in 30 minutes.',
        });
        return;
      }

      const challengeId = crypto.randomBytes(16).toString('hex');
      const rawToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = now + 10 * 60 * 1000; // 10 minutes

      academyChallenges.set(challengeId, {
        id: challengeId,
        uid: user.uid,
        email: user.email,
        tokenHash: sha256Hex(rawToken),
        expiresAt,
        used: false,
        attemptsLeft: 5,
        createdAt: now,
      });

      history.push(now);
      challengeResendHistory.set(user.uid, history);

      const origin = getSafeRequestOrigin(req);
      const verifyUrl = `${origin}/verify-academy?challengeId=${encodeURIComponent(
        challengeId
      )}&token=${encodeURIComponent(rawToken)}`;

      const html = wrapCircaEmail(
        'Confirm CIRCA Academy Sign-In',
        `<p>A password-verified sign-in attempt was initiated for the CIRCA Academy owner account (${escapeHtml(
          user.email
        )}).</p>
         <p>Click the single-use verification link below within <strong>10 minutes</strong> to complete authentication and start your Academy session:</p>
         <p style="margin:24px 0;"><a href="${escapeHtml(
           verifyUrl
         )}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:6px;font-weight:600;">Verify Academy Sign-In</a></p>
         <p style="font-size:12px;color:#64748b;">If you did not initiate this login, ignore this email and change your password immediately.</p>`
      );

      const emailResult = await sendRealEmail(
        user.email,
        'CIRCA Academy — Verification Link Required',
        html,
        `Confirm your CIRCA Academy sign-in within 10 minutes:\n${verifyUrl}\n\nIf you did not request this, ignore this email.`
      );

      res.json({
        challengeId,
        expiresAt,
        emailDeliveryStatus: emailResult.status,
        emailProvider: emailResult.provider,
        emailMessageId: emailResult.messageId || null,
        emailError: emailResult.error || null,
      });
    }
  );

  // --- CIRCA Academy Step 4: Verify Single-Use Challenge & Issue Session ---
  app.post(
    '/api/academy/login/verify-challenge',
    requireFirebaseAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const user = req.authUser!;
      if (user.email !== ACADEMY_OWNER_EMAIL) {
        res.status(403).json({ error: 'Access denied. Unauthorized account.' });
        return;
      }

      const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
      const rawToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';

      if (!challengeId || !rawToken) {
        res.status(400).json({ error: 'Verification challenge ID and token are required.' });
        return;
      }

      const challenge = academyChallenges.get(challengeId);
      if (!challenge) {
        res.status(404).json({ error: 'Verification link is invalid or was not found.' });
        return;
      }

      if (challenge.uid !== user.uid || challenge.email !== user.email) {
        res.status(403).json({
          error: 'Verification link does not belong to the currently authenticated account.',
        });
        return;
      }

      if (challenge.used) {
        res.status(410).json({ error: 'This verification link has already been used.' });
        return;
      }

      if (Date.now() > challenge.expiresAt) {
        challenge.used = true;
        res.status(410).json({ error: 'This verification link has expired. Request a new link.' });
        return;
      }

      if (challenge.attemptsLeft <= 0) {
        challenge.used = true;
        res.status(429).json({
          error: 'Too many invalid verification attempts. Please start a new login challenge.',
        });
        return;
      }

      const candidateHash = sha256Hex(rawToken);
      if (!safeEqualHex(candidateHash, challenge.tokenHash)) {
        challenge.attemptsLeft -= 1;
        res.status(400).json({
          error: `Invalid verification token. ${challenge.attemptsLeft} attempt(s) remaining.`,
        });
        return;
      }

      // Single-use invalidation
      challenge.used = true;
      const session = createSignedAcademySession(user.uid, user.email);
      res.json({
        verified: true,
        academySessionToken: session.token,
        expiresAt: session.expiresAt,
      });
    }
  );

  // --- CIRCA Academy Session Verification ---
  app.get(
    '/api/academy/session',
    requireFirebaseAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const user = req.authUser!;
      const sessionHeader = String(req.headers['x-academy-session'] || '').trim();
      if (user.email !== ACADEMY_OWNER_EMAIL) {
        res.status(403).json({ active: false, error: 'Unauthorized account.' });
        return;
      }
      const result = verifySignedAcademySession(sessionHeader, user.uid, user.email);
      if (!result.valid) {
        res.status(401).json({ active: false, error: 'Email verification session required.' });
        return;
      }
      res.json({ active: true, expiresAt: result.expiresAt, email: user.email });
    }
  );

  app.post(
    '/api/academy/logout',
    requireFirebaseAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const user = req.authUser!;
      const sessionHeader = String(req.headers['x-academy-session'] || '').trim();
      if (sessionHeader) {
        const result = verifySignedAcademySession(sessionHeader, user.uid, user.email);
        if (result.jti) revokedSessionIds.add(result.jti);
      }
      res.json({ loggedOut: true });
    }
  );

  // --- Transactional Email Dispatch ---
  app.post(
    '/api/email/send',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const ip = req.ip || 'unknown';
      if (!checkRateLimit(`email_${req.authUser!.uid}_${ip}`, 20, 10 * 60 * 1000)) {
        res.status(429).json({
          status: 'failed',
          provider: isEmailProviderConfigured(),
          error: 'Email rate limit exceeded. Try again shortly.',
        });
        return;
      }

      const to = typeof req.body?.to === 'string' ? req.body.to.trim() : '';
      const template = typeof req.body?.template === 'string' ? req.body.template.trim() : '';
      const data = (req.body?.data || {}) as Record<string, string>;

      if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
        res.status(400).json({ status: 'failed', error: 'Invalid recipient email address.' });
        return;
      }

      let subject = 'CIRCA Notification';
      let title = 'CIRCA Platform Notification';
      let bodyHtml = '';
      let text = '';

      switch (template) {
        case 'school_approved':
          subject = `School Application Approved — ${data.schoolName || 'CIRCA'}`;
          title = 'Your School Application Was Approved';
          bodyHtml = `<p>Dear ${escapeHtml(data.ownerName || 'School Administrator')},</p>
            <p><strong>${escapeHtml(data.schoolName)}</strong> has been approved on CIRCA.</p>
            <p>Please sign in to the School Portal using your registered official email to activate your workspace and manage staff, classrooms, and students.</p>
            ${data.notes ? `<p><strong>Academy Notes:</strong> ${escapeHtml(data.notes)}</p>` : ''}`;
          text = `${data.schoolName} has been approved on CIRCA. Sign in to activate your workspace.`;
          break;
        case 'school_rejected':
          subject = `School Application Update — ${data.schoolName || 'CIRCA'}`;
          title = 'Update on Your School Application';
          bodyHtml = `<p>Dear ${escapeHtml(data.ownerName || 'Applicant')},</p>
            <p>We reviewed the application for <strong>${escapeHtml(data.schoolName)}</strong> and cannot approve it at this time.</p>
            ${data.notes ? `<p><strong>Reason / Notes:</strong> ${escapeHtml(data.notes)}</p>` : ''}`;
          text = `Update on ${data.schoolName}: unable to approve at this time. ${data.notes || ''}`;
          break;
        case 'school_suspended':
          subject = `Important: School Workspace Suspended — ${data.schoolName || 'CIRCA'}`;
          title = 'School Workspace Suspended';
          bodyHtml = `<p>Access to protected CIRCA workspace services for <strong>${escapeHtml(
            data.schoolName
          )}</strong> has been suspended by CIRCA Academy.</p>
            <p><strong>Reason:</strong> ${escapeHtml(data.reason || 'Administrative review')}</p>
            <p>All existing school records remain preserved. Contact CIRCA Academy administration for restoration details.</p>`;
          text = `${data.schoolName} workspace has been suspended. Reason: ${data.reason || 'Administrative review'}.`;
          break;
        case 'school_restored':
          subject = `School Workspace Restored — ${data.schoolName || 'CIRCA'}`;
          title = 'School Workspace Access Restored';
          bodyHtml = `<p>Access to CIRCA for <strong>${escapeHtml(
            data.schoolName
          )}</strong> has been restored by CIRCA Academy. Authorized staff may now sign in normally.</p>`;
          text = `Access to CIRCA for ${data.schoolName} has been restored.`;
          break;
        case 'staff_invitation': {
          const inviteUrl = data.inviteUrl || '';
          const safeUrl = /^https?:\/\//i.test(inviteUrl) ? inviteUrl : '#';
          subject = `Invitation to Join ${data.schoolName || 'CIRCA School Workspace'}`;
          title = 'You Have Been Invited to CIRCA';
          bodyHtml = `<p>You have been invited to join <strong>${escapeHtml(
            data.schoolName
          )}</strong> as <strong>${escapeHtml(data.roleLabel || 'Staff')}</strong>.</p>
            <p style="margin:24px 0;"><a href="${escapeHtml(
              safeUrl
            )}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:6px;font-weight:600;">Accept Invitation</a></p>
            <p style="font-size:12px;color:#64748b;">This invitation is strictly bound to your email address and school workspace.</p>`;
          text = `You are invited to join ${data.schoolName} as ${data.roleLabel}. Accept at: ${safeUrl}`;
          break;
        }
        default:
          subject = data.subject || 'CIRCA Notification';
          title = data.title || 'CIRCA Platform Update';
          bodyHtml = `<p>${escapeHtml(data.message || '')}</p>`;
          text = data.message || '';
          break;
      }

      const result = await sendRealEmail(to, subject, wrapCircaEmail(title, bodyHtml), text);
      res.json(result);
    }
  );

  // --- Server-Side Validation for Excel Student Imports ---
  app.post(
    '/api/students/validate-import',
    requireFirebaseAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const rows = Array.isArray(req.body?.rows) ? req.body.rows : null;
      const existingNumbers = new Set<string>(
        Array.isArray(req.body?.existingNumbers)
          ? req.body.existingNumbers.map((v: unknown) => String(v).trim().toUpperCase())
          : []
      );

      if (!rows || rows.length === 0) {
        res.status(400).json({ error: 'No student rows were provided for validation.' });
        return;
      }
      if (rows.length > 500) {
        res.status(400).json({ error: 'Import batches are limited to 500 students per upload.' });
        return;
      }

      const sanitizeCell = (v: unknown, maxLen: number): string => {
        let s = String(v ?? '').trim();
        if (/^[=+\-@\t\r]/.test(s)) s = s.replace(/^[=+\-@\t\r]+/, '');
        return s.slice(0, maxLen);
      };

      const seenInBatch = new Set<string>();
      const valid: Record<string, string>[] = [];
      const invalid: { rowNumber: number; studentNumber: string; reason: string; raw: Record<string, string> }[] = [];

      rows.forEach((rawRow: Record<string, unknown>, idx: number) => {
        const rowNumber = idx + 2; // 1-indexed with header row
        const studentNumber = sanitizeCell(rawRow.studentNumber, 64);
        const firstName = sanitizeCell(rawRow.firstName, 100);
        const lastName = sanitizeCell(rawRow.lastName, 100);
        const gradeLevel = sanitizeCell(rawRow.gradeLevel, 60);
        const sdmsNumber = sanitizeCell(rawRow.sdmsNumber || studentNumber, 64);
        const parentName = sanitizeCell(rawRow.parentName, 140);
        const parentPhone = sanitizeCell(rawRow.parentPhone, 40);

        const normalized = {
          studentNumber,
          sdmsNumber,
          firstName,
          lastName,
          gradeLevel,
          parentName,
          parentPhone,
        };

        const key = studentNumber.toUpperCase();
        if (!studentNumber) {
          invalid.push({ rowNumber, studentNumber, reason: 'Missing required Student ID.', raw: normalized });
        } else if (!firstName || !lastName) {
          invalid.push({
            rowNumber,
            studentNumber,
            reason: 'Missing required first name or last name.',
            raw: normalized,
          });
        } else if (existingNumbers.has(key)) {
          invalid.push({
            rowNumber,
            studentNumber,
            reason: 'Student ID already exists in this school.',
            raw: normalized,
          });
        } else if (seenInBatch.has(key)) {
          invalid.push({
            rowNumber,
            studentNumber,
            reason: 'Duplicate Student ID within the uploaded file.',
            raw: normalized,
          });
        } else {
          seenInBatch.add(key);
          valid.push(normalized);
        }
      });

      res.json({
        totalRows: rows.length,
        validCount: valid.length,
        invalidCount: invalid.length,
        valid,
        invalid,
      });
    }
  );

  // --- Unknown API handler ---
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // --- Vite Dev Middleware or Static Production Build ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, '.');
    const altDist = path.resolve(__dirname, 'dist');
    const staticDir = fs.existsSync(path.join(altDist, 'index.html')) ? altDist : distDir;
    app.use(express.static(staticDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || '3000');
  app.listen(port, '0.0.0.0', () => {
    console.log(`CIRCA server running on port ${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CIRCA server:', err);
  process.exit(1);
});
