import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv';
import { createApiApp } from './api/index.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export { createApiApp };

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

startServer().catch((err) => {
  console.error('Failed to start CIRCA server:', err);
  process.exit(1);
});
