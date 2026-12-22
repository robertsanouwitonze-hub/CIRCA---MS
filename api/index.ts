import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import nodemailer from 'nodemailer';

// Load public Firebase config (no secrets) to verify Firebase ID tokens
function resolveFirebaseProjectId(): string {
  const fallback = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'gen-lang-client-0933741492';
  try {
    const target = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(target)) {
      const parsed = JSON.parse(fs.readFileSync(target, 'utf8')) as { projectId?: string };
      if (parsed.projectId) return parsed.projectId;
    }
  } catch {
    // Fallback stays on configured project ID
  }
  return fallback;
}

const firebaseProjectId = resolveFirebaseProjectId();

const ACADEMY_OWNER_EMAIL = (process.env.ACADEMY_OWNER_EMAIL || 'robertsanouwitonze@gmail.com')
  .trim()
  .toLowerCase();

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// --- Brevo Email Configuration (REST API primary, Brevo SMTP fallback; Resend ignored) ---
const BREVO_API_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';

function getBrevoEmailConfig() {
  const apiKey = (process.env.BREVO_API_KEY || '').trim();
  const senderEmail = (
    process.env.EMAIL_FROM ||
    process.env.BREVO_SENDER_EMAIL ||
    (process.env.SMTP_USER && !process.env.SMTP_HOST?.toLowerCase().includes('resend.com')
      ? process.env.SMTP_USER
      : '')
  ).trim();
  const senderName = stripHeaderNewlines(
    (process.env.BREVO_SENDER_NAME || 'CIRCA-Management System').slice(0, 100)
  );

  if (apiKey) {
    return {
      mode: 'api' as const,
      configured: Boolean(senderEmail && isValidEmailAddress(senderEmail)),
      apiKey,
      senderEmail,
      senderName,
      provider: 'Brevo API',
      host: 'api.brevo.com',
      missingSender: !senderEmail || !isValidEmailAddress(senderEmail),
    };
  }

  const rawHost = (process.env.SMTP_HOST || '').trim();
  const isLegacyResend = rawHost.toLowerCase().includes('resend.com');
  const host = !rawHost || isLegacyResend ? 'smtp-relay.brevo.com' : rawHost;
  const parsedPort = Number(process.env.SMTP_PORT || '587');
  const port = Number.isFinite(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 587;
  const secure = String(process.env.SMTP_SECURE || 'false').trim().toLowerCase() === 'true';
  const user = isLegacyResend ? '' : (process.env.SMTP_USER || '').trim();
  const pass = isLegacyResend ? '' : process.env.SMTP_PASS || '';
  const from = (process.env.EMAIL_FROM || process.env.BREVO_SENDER_EMAIL || user).trim();

  return {
    mode: 'smtp' as const,
    configured: Boolean(host && user && pass && from && isValidEmailAddress(from)),
    host,
    port,
    secure,
    user,
    pass,
    senderEmail: from,
    senderName,
    provider: 'Brevo SMTP',
    missingSender: Boolean(user && pass && (!from || !isValidEmailAddress(from))),
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripHeaderNewlines(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function safeHttpUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function isValidEmailAddress(email: string): boolean {
  return email.length <= 160 && /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email);
}

// --- Firebase ID Token Verification (node:crypto + Google Public X.509 Certs) ---
// Avoids bundling firebase-admin (~40MB+) inside serverless functions while performing
// the exact RS256 cryptographic signature and claims checks specified by Firebase Auth.
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function fetchGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }

  const response = await fetch(GOOGLE_CERTS_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch Firebase public certificates (${response.status}).`);
  }

  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSeconds = maxAgeMatch ? Math.max(60, Math.min(86400, Number(maxAgeMatch[1]))) : 3600;
  const certs = (await response.json()) as Record<string, string>;

  cachedCerts = {
    certs,
    expiresAt: now + maxAgeSeconds * 1000,
  };
  return certs;
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser | null> {
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, signatureB64] = parts;
  let header: { alg?: string; kid?: string };
  let payload: {
    exp?: number;
    iat?: number;
    auth_time?: number;
    aud?: string;
    iss?: string;
    sub?: string;
    email?: string;
    email_verified?: boolean;
  };

  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return null;
  }

  let certs = await fetchGooglePublicCerts(false);
  let cert = certs[header.kid];
  if (!cert) {
    certs = await fetchGooglePublicCerts(true);
    cert = certs[header.kid];
  }
  if (!cert) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  let signatureValid = false;
  try {
    signatureValid = verifier.verify(cert, Buffer.from(signatureB64, 'base64url'));
  } catch {
    return null;
  }
  if (!signatureValid) return null;

  const nowSeconds = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${firebaseProjectId}`;

  if (
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSeconds ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSeconds + 300 ||
    (typeof payload.auth_time === 'number' && payload.auth_time > nowSeconds + 300) ||
    payload.aud !== firebaseProjectId ||
    payload.iss !== expectedIssuer ||
    typeof payload.sub !== 'string' ||
    !payload.sub ||
    payload.sub.length > 128
  ) {
    return null;
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email.toLowerCase() : '',
    emailVerified: Boolean(payload.email_verified),
  };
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

// --- Revocable Signed Academy Session Tokens ---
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

// --- Auth Middleware ---
interface AuthenticatedRequest extends Request {
  authUser?: VerifiedFirebaseUser;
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
    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified) {
      res.status(401).json({ error: 'Invalid or expired authentication token.' });
      return;
    }
    req.authUser = verified;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

export function createApiApp() {
  const app = express();
  app.set('trust proxy', 1);

  const jsonParser = express.json({ limit: '2mb' });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.body !== undefined && req.body !== null) {
      next();
      return;
    }
    jsonParser(req, res, next);
  });

  // --- Public System Status (No secrets exposed) ---
  app.get('/api/system/status', (_req: Request, res: Response) => {
    const emailCfg = getBrevoEmailConfig();
    res.json({
      academyOwnerConfigured: Boolean(ACADEMY_OWNER_EMAIL),
      publicRegistrationEnabled: process.env.PUBLIC_SCHOOL_REGISTRATION_ENABLED !== 'false',
      firebaseProjectId,
      emailConfigured: emailCfg.configured,
      emailProvider: emailCfg.provider,
      smtpHost: emailCfg.host,
    });
  });

  // --- Transactional Email via Brevo SMTP (Authenticated & Server-Templated) ---
  app.post(
    '/api/email/send',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const user = req.authUser!;
      if (!checkRateLimit(`email_send_${user.uid}`, 20, 15 * 60 * 1000)) {
        res.status(429).json({
          sent: false,
          configured: true,
          error: 'Email rate limit reached. Please wait 15 minutes before sending more emails.',
        });
        return;
      }

      const toRaw = typeof req.body?.to === 'string' ? stripHeaderNewlines(req.body.to) : '';
      const subjectRaw = typeof req.body?.subject === 'string' ? stripHeaderNewlines(req.body.subject).slice(0, 160) : '';
      const headingRaw = typeof req.body?.heading === 'string' ? req.body.heading.trim().slice(0, 140) : subjectRaw;
      const messageRaw = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 2000) : '';
      const actionLabelRaw = typeof req.body?.actionLabel === 'string' ? req.body.actionLabel.trim().slice(0, 60) : '';
      const actionUrlRaw = typeof req.body?.actionUrl === 'string' ? req.body.actionUrl.trim() : '';

      const emailCfg = getBrevoEmailConfig();

      if (!isValidEmailAddress(toRaw)) {
        res.status(400).json({ sent: false, configured: emailCfg.configured, error: 'Valid recipient email address is required.' });
        return;
      }
      if (!subjectRaw || !messageRaw) {
        res.status(400).json({ sent: false, configured: emailCfg.configured, error: 'Email subject and message are required.' });
        return;
      }

      const verifiedActionUrl = actionUrlRaw ? safeHttpUrl(actionUrlRaw) : null;
      if (actionUrlRaw && !verifiedActionUrl) {
        res.status(400).json({ sent: false, configured: emailCfg.configured, error: 'Action link must use http:// or https://.' });
        return;
      }

      if (!emailCfg.configured) {
        res.status(503).json({
          sent: false,
          configured: false,
          error: emailCfg.missingSender
            ? 'Set EMAIL_FROM to a verified sender email address in your Brevo account.'
            : 'Brevo is not configured yet. Set BREVO_API_KEY and EMAIL_FROM (recommended), or set SMTP_HOST=smtp-relay.brevo.com, SMTP_PORT=587, SMTP_SECURE=false, SMTP_USER, and SMTP_PASS.',
        });
        return;
      }

      const safeHeading = escapeHtml(headingRaw || 'CIRCA Notification');
      const safeMessageHtml = escapeHtml(messageRaw).replace(/\r?\n/g, '<br />');
      const safeActionLabel = escapeHtml(actionLabelRaw || 'Open Link');
      const safeActionHref = verifiedActionUrl ? escapeHtml(verifiedActionUrl) : '';

      const actionBlockHtml = verifiedActionUrl
        ? `<p style="margin:24px 0;"><a href="${safeActionHref}" style="display:inline-block;padding:10px 18px;background:#1d4ed8;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;font-size:14px;">${safeActionLabel}</a></p>
           <p style="font-size:12px;color:#64748b;word-break:break-all;">Or copy this link: ${safeActionHref}</p>`
        : '';

      const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
      <div style="padding:18px 24px;border-bottom:1px solid #e2e8f0;background:#f0f9ff;">
        <div style="font-size:14px;font-weight:700;color:#0f172a;">CIRCA-Management System</div>
      </div>
      <div style="padding:24px;">
        <h1 style="margin:0 0 12px 0;font-size:18px;font-weight:600;color:#0f172a;">${safeHeading}</h1>
        <p style="margin:0;font-size:14px;line-height:1.6;color:#334155;">${safeMessageHtml}</p>
        ${actionBlockHtml}
      </div>
      <div style="padding:14px 24px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
        Authorized adult communication from CIRCA-Management System.
      </div>
    </div>
  </body>
</html>`;

      const textParts = [headingRaw, '', messageRaw];
      if (verifiedActionUrl) {
        textParts.push('', `${actionLabelRaw || 'Open Link'}: ${verifiedActionUrl}`);
      }
      const text = textParts.join('\n');

      try {
        if (emailCfg.mode === 'api') {
          const brevoRes = await fetch(BREVO_API_ENDPOINT, {
            method: 'POST',
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/json',
              'api-key': emailCfg.apiKey,
            },
            body: JSON.stringify({
              sender: {
                name: emailCfg.senderName,
                email: emailCfg.senderEmail,
              },
              to: [{ email: toRaw }],
              subject: subjectRaw,
              htmlContent: html,
              textContent: text,
            }),
            signal: AbortSignal.timeout(12000),
          });

          if (!brevoRes.ok) {
            const errText = await brevoRes.text().catch(() => '');
            console.error('Brevo API send failed:', brevoRes.status, errText.slice(0, 300));
            res.status(502).json({
              sent: false,
              configured: true,
              error: `Brevo API rejected the email (HTTP ${brevoRes.status}). Verify BREVO_API_KEY and that EMAIL_FROM is a verified sender in Brevo.`,
            });
            return;
          }

          res.json({ sent: true, configured: true, provider: 'Brevo API' });
          return;
        }

        const transporter = nodemailer.createTransport({
          host: emailCfg.host,
          port: emailCfg.port,
          secure: emailCfg.secure,
          auth: {
            user: emailCfg.user,
            pass: emailCfg.pass,
          },
          connectionTimeout: 10000,
          greetingTimeout: 10000,
          socketTimeout: 15000,
        });

        await transporter.sendMail({
          from: `"${emailCfg.senderName.replace(/"/g, '')}" <${stripHeaderNewlines(emailCfg.senderEmail)}>`,
          to: toRaw,
          subject: subjectRaw,
          text,
          html,
        });

        res.json({ sent: true, configured: true, provider: 'Brevo SMTP' });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Brevo delivery error';
        console.error('Brevo email send failed:', msg);
        res.status(502).json({
          sent: false,
          configured: true,
          error:
            emailCfg.mode === 'api'
              ? 'Brevo API failed to send the email. Verify BREVO_API_KEY and EMAIL_FROM.'
              : 'Brevo SMTP failed to send the email. Verify SMTP_USER, SMTP_PASS, and your verified sender address.',
        });
      }
    }
  );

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
      res.status(403).json({
        authorized: false,
        error: 'Access denied. This email address is not authorized for CIRCA Academy ownership.',
      });
      return;
    }

    res.json({ authorized: true });
  });

  // --- CIRCA Academy Step 2: Create Signed Session After Firebase Auth ---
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
        res.status(401).json({ active: false, error: 'Academy session required.' });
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
        const rowNumber = idx + 2;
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

  // --- JSON Error Handler ---
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('CIRCA API error:', err);
    if (res.headersSent) return;
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}

const app = createApiApp();

export default app;
