import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response, type NextFunction } from 'express';
import dotenv from 'dotenv';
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
  const cwdCfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const target = fs.existsSync(cfgPath)
    ? cfgPath
    : fs.existsSync(altCfgPath)
    ? altCfgPath
    : fs.existsSync(cwdCfgPath)
    ? cwdCfgPath
    : null;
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

export function createApiApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // --- Public System Status (No secrets exposed) ---
  app.get('/api/system/status', (_req: Request, res: Response) => {
    res.json({
      academyOwnerConfigured: Boolean(ACADEMY_OWNER_EMAIL),
      publicRegistrationEnabled: process.env.PUBLIC_SCHOOL_REGISTRATION_ENABLED !== 'false',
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

  return app;
}

async function startServer() {
  const app = createApiApp();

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

const isDirectExecution =
  !process.env.VERCEL &&
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution) {
  startServer().catch((err) => {
    console.error('Failed to start CIRCA server:', err);
    process.exit(1);
  });
}
