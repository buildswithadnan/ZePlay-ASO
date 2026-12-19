import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import sharp from 'sharp';
import { createServer as createViteServer } from 'vite';
import { createMcpServer } from './mcp-server';
import { getFirebaseAdminApp } from './lib/firebase/admin';
import { requireFirebaseSession, type AuthenticatedRequest } from './lib/firebase/session';
import { analyzeAppScreenshots } from './lib/ai/screenshot-analysis';
import { generateCreativeDirections } from './lib/ai/creative-direction';
import { generateMarketingSuite } from './lib/ai/marketing-copy';
import { localizePlayKitContent } from './lib/ai/localization';
import { generateVectorDesignConcepts } from './lib/ai/image-generation';
import { SUPPORTED_LANGUAGES, type SupportedLocale } from './lib/types/playkit';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function bootstrap() {
  const app = express();
  app.set('trust proxy', true);

  const allowLocalMcpRequest = (
    req: Request,
    res: Response,
    next: express.NextFunction
  ) => {
    const normalizeHost = (value: string) => value.toLowerCase().replace(/^\[|\]$/g, '');
    const remoteAddress = req.socket.remoteAddress?.replace(/^::ffff:/, '');
    const host = req.get('host');
    let hostname = '';
    try {
      hostname = normalizeHost(new URL(`http://${host}`).hostname);
    } catch {
      res.status(400).json({ error: 'Invalid Host header.' });
      return;
    }
    if (
      !remoteAddress ||
      !(remoteAddress === '::1' || remoteAddress.startsWith('127.')) ||
      !['localhost', '127.0.0.1', '::1'].includes(hostname)
    ) {
      res.status(403).json({ error: 'The MCP endpoint only accepts local connections.' });
      return;
    }

    const origin = req.get('origin');
    if (origin) {
      try {
        const originUrl = new URL(origin);
        const originHostname = normalizeHost(originUrl.hostname);
        if (
          !['localhost', '127.0.0.1', '::1'].includes(originHostname) ||
          originHostname !== hostname
        ) {
          res.status(403).json({ error: 'The MCP endpoint only accepts local origins.' });
          return;
        }
      } catch {
        res.status(400).json({ error: 'Invalid Origin header.' });
        return;
      }
    }
    next();
  };

  app.post(
    '/mcp',
    allowLocalMcpRequest,
    express.json({ limit: '128mb' }),
    async (req: Request, res: Response) => {
      const server = createMcpServer();
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
      res.on('close', () => {
        void transport.close();
        void server.close();
      });
      try {
        await server.connect(transport);
        await transport.handleRequest(req, res, req.body);
      } catch (error) {
        console.error('MCP request error:', error);
        if (!res.headersSent) {
          res.status(500).json({ error: 'Failed to handle MCP request.' });
        }
        await transport.close();
        await server.close();
      }
    }
  );

  app.all('/mcp', allowLocalMcpRequest, (_req: Request, res: Response) => {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'The stateless MCP endpoint only accepts POST requests.' });
  });

  app.use(express.json({ limit: '25mb' }));

  let firebaseAdminProjectId: string | null = null;
  try {
    firebaseAdminProjectId = getFirebaseAdminApp().options.projectId ?? null;
  } catch {
    firebaseAdminProjectId = null;
  }

  app.get('/api/health', (_req: Request, res: Response) => {
    const aiProvider = process.env.AI_PROVIDER || 'gemini';
    res.json({
      ok: true,
      service: 'playkit-ai',
      config: {
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
        aiProvider,
        aiConfigured:
          aiProvider === 'openai-compatible'
            ? Boolean(
                process.env.OPENAI_COMPATIBLE_BASE_URL && process.env.OPENAI_COMPATIBLE_MODEL
              )
            : aiProvider === 'gemini' && Boolean(process.env.GEMINI_API_KEY),
        firebaseAdminConfigured: Boolean(firebaseAdminProjectId),
        firebaseProjectId: firebaseAdminProjectId,
      },
    });
  });

  app.post(
    '/api/auth/session',
    requireFirebaseSession,
    (req: AuthenticatedRequest, res: Response) => {
      res.json({
        ...req.firebaseUser,
        verified: true,
      });
    }
  );

  app.post(
    '/api/ai/analyze-screenshots',
    requireFirebaseSession,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const { appName, category, description, targetAudience, screenshots } = req.body ?? {};
        if (typeof appName !== 'string' || !appName.trim()) {
          res.status(400).json({ error: 'Application name is required for analysis.' });
          return;
        }
        if (!Array.isArray(screenshots) || screenshots.length === 0) {
          res.status(400).json({ error: 'Upload at least one screenshot to analyze.' });
          return;
        }
        if (screenshots.length > 10) {
          res.status(400).json({ error: 'Analyze up to 10 screenshots per request.' });
          return;
        }

        const sanitizedShots = screenshots.map((shot: unknown, idx: number) => {
          const item = (shot ?? {}) as Record<string, unknown>;
          const mimeType =
            item.mimeType === 'image/png' || item.mimeType === 'image/jpeg'
              ? item.mimeType
              : 'image/jpeg';
          const base64 = typeof item.base64 === 'string' ? item.base64 : '';
          if (!base64 || base64.length > 12_000_000) {
            throw new Error(`Invalid or oversized screenshot payload at index ${idx}.`);
          }
          return {
            screenshotId:
              typeof item.screenshotId === 'string' ? item.screenshotId : `shot-${idx}`,
            fileName:
              typeof item.fileName === 'string' ? item.fileName : `screenshot-${idx + 1}.jpg`,
            mimeType,
            base64,
          };
        });

        const analysis = await analyzeAppScreenshots({
          appName: appName.trim(),
          category: typeof category === 'string' ? category : 'Productivity',
          description: typeof description === 'string' ? description : '',
          targetAudience: typeof targetAudience === 'string' ? targetAudience : '',
          screenshots: sanitizedShots,
        });

        res.json({ analysis });
      } catch (error) {
        console.error('Screenshot analysis error:', error);
        const message =
          error instanceof Error ? error.message : 'Failed to analyze screenshots with Gemini.';
        res.status(502).json({ error: message });
      }
    }
  );

  app.post(
    '/api/ai/creative-direction',
    requireFirebaseSession,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const { appName, category, description, brandColors, analysis } = req.body ?? {};
        if (typeof appName !== 'string' || !appName.trim()) {
          res.status(400).json({ error: 'Application name is required.' });
          return;
        }

        const concepts = await generateCreativeDirections({
          appName: appName.trim(),
          category: typeof category === 'string' ? category : 'Productivity',
          description: typeof description === 'string' ? description : '',
          brandColors: {
            primary:
              typeof brandColors?.primary === 'string' ? brandColors.primary : '#2563EB',
            secondary:
              typeof brandColors?.secondary === 'string' ? brandColors.secondary : '#0F172A',
            accent: typeof brandColors?.accent === 'string' ? brandColors.accent : '#0EA5E9',
          },
          analysis,
        });

        res.json({ concepts });
      } catch (error) {
        console.error('Creative direction error:', error);
        const message =
          error instanceof Error ? error.message : 'Failed to generate creative concepts.';
        res.status(502).json({ error: message });
      }
    }
  );

  app.post(
    '/api/ai/marketing',
    requireFirebaseSession,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const {
          appName,
          category,
          description,
          developerName,
          targetAudience,
          targetCountries,
          analysis,
        } = req.body ?? {};
        if (typeof appName !== 'string' || !appName.trim()) {
          res.status(400).json({ error: 'Application name is required.' });
          return;
        }

        const marketing = await generateMarketingSuite({
          appName: appName.trim(),
          category: typeof category === 'string' ? category : 'Productivity',
          description: typeof description === 'string' ? description : '',
          developerName:
            typeof developerName === 'string' && developerName.trim()
              ? developerName.trim()
              : 'Independent Developer',
          targetAudience:
            typeof targetAudience === 'string' ? targetAudience : 'Android mobile users',
          targetCountries:
            typeof targetCountries === 'string' ? targetCountries : 'Global',
          analysis,
        });

        res.json({ marketing });
      } catch (error) {
        console.error('Marketing suite error:', error);
        const message =
          error instanceof Error ? error.message : 'Failed to generate marketing copy.';
        res.status(502).json({ error: message });
      }
    }
  );

  app.post(
    '/api/ai/localize',
    requireFirebaseSession,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const { targetLocale, appName, listing, screenCopy, marketingSnippet } =
          req.body ?? {};
        const validLocale = SUPPORTED_LANGUAGES.some((l) => l.code === targetLocale);
        if (!validLocale) {
          res.status(400).json({ error: 'Unsupported target localization language.' });
          return;
        }
        if (typeof appName !== 'string' || !appName.trim()) {
          res.status(400).json({ error: 'Application name is required.' });
          return;
        }

        const localized = await localizePlayKitContent({
          targetLocale: targetLocale as SupportedLocale,
          appName: appName.trim(),
          listing: {
            title: String(listing?.title ?? appName).slice(0, 30),
            shortDescription: String(listing?.shortDescription ?? '').slice(0, 80),
            fullDescription: String(listing?.fullDescription ?? '').slice(0, 4000),
          },
          screenCopy: Array.isArray(screenCopy)
            ? screenCopy.map((s: Record<string, unknown>) => ({
                screenshotId: String(s?.screenshotId ?? ''),
                headline: String(s?.headline ?? ''),
                subtitle: String(s?.subtitle ?? ''),
              }))
            : [],
          marketingSnippet: String(marketingSnippet ?? ''),
        });

        res.json({ localized });
      } catch (error) {
        console.error('Localization error:', error);
        const message = error instanceof Error ? error.message : 'Localization failed.';
        res.status(502).json({ error: message });
      }
    }
  );

  app.post(
    '/api/ai/vector-concepts',
    requireFirebaseSession,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const { kind, appName, category, description, brandColors } = req.body ?? {};
        if (kind !== 'app_icon' && kind !== 'feature_graphic' && kind !== 'screenshot_bg') {
          res.status(400).json({ error: 'Invalid artwork concept kind.' });
          return;
        }
        if (typeof appName !== 'string' || !appName.trim()) {
          res.status(400).json({ error: 'Application name is required.' });
          return;
        }

        const concepts = await generateVectorDesignConcepts({
          kind,
          appName: appName.trim(),
          category: typeof category === 'string' ? category : 'Productivity',
          description: typeof description === 'string' ? description : '',
          brandColors: {
            primary:
              typeof brandColors?.primary === 'string' ? brandColors.primary : '#2563EB',
            secondary:
              typeof brandColors?.secondary === 'string' ? brandColors.secondary : '#0F172A',
            accent: typeof brandColors?.accent === 'string' ? brandColors.accent : '#0EA5E9',
          },
        });

        res.json({ concepts });
      } catch (error) {
        console.error('Vector concept generation error:', error);
        const message =
          error instanceof Error ? error.message : 'Failed to generate artwork concepts.';
        res.status(502).json({ error: message });
      }
    }
  );

  app.post(
    '/api/export/process-image',
    requireFirebaseSession,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const { imageDataUrl, width, height, format, stripAlpha, backgroundColor } =
          req.body ?? {};
        if (typeof imageDataUrl !== 'string' || !imageDataUrl.startsWith('data:image/')) {
          res.status(400).json({ error: 'Valid imageDataUrl is required.' });
          return;
        }

        const targetW = Number(width);
        const targetH = Number(height);
        if (
          !Number.isFinite(targetW) ||
          !Number.isFinite(targetH) ||
          targetW < 64 ||
          targetH < 64 ||
          targetW > 4096 ||
          targetH > 4096
        ) {
          res.status(400).json({ error: 'Export dimensions must be between 64 and 4096 px.' });
          return;
        }

        const base64Part = imageDataUrl.split(',')[1];
        if (!base64Part) {
          res.status(400).json({ error: 'Malformed image data URL.' });
          return;
        }

        const inputBuffer = Buffer.from(base64Part, 'base64');
        let pipeline = sharp(inputBuffer).resize(Math.round(targetW), Math.round(targetH), {
          fit: 'fill',
        });

        if (stripAlpha || format === 'jpeg') {
          pipeline = pipeline.flatten({
            background: typeof backgroundColor === 'string' ? backgroundColor : '#0F172A',
          });
        }

        if (format === 'jpeg') {
          const out = await pipeline.jpeg({ quality: 94, mozjpeg: true }).toBuffer();
          res.setHeader('Content-Type', 'image/jpeg');
          res.send(out);
          return;
        }

        const out = await pipeline.png({ compressionLevel: 9 }).toBuffer();
        res.setHeader('Content-Type', 'image/png');
        res.send(out);
      } catch (error) {
        console.error('Sharp export processing error:', error);
        res.status(500).json({ error: 'Failed to process export image.' });
      }
    }
  );

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PlayKit AI studio running on http://0.0.0.0:${PORT}`);
    console.log(`Streamable HTTP MCP endpoint available at http://localhost:${PORT}/mcp`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start PlayKit AI server:', err);
  process.exit(1);
});
