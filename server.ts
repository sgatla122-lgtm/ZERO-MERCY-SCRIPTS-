import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { NextFunction, Request, Response } from 'express';
import { getGeminiClient } from './server/geminiClient';
import {
  broadcastLiveEvent,
  getLiveClientCount,
  registerLiveClient,
  unregisterLiveClient,
} from './server/liveEvents';
import {
  getExecutorThumbnailBuffer,
  getExternalThumbBuffer,
  getRobloxThumbnailBuffer,
  resolveRobloxPlaceId,
} from './server/robloxThumbs';
import {
  getStore,
  hashPassword,
  publicUser,
  safeUrl,
  saveStore,
  signSessionToken,
  syncExternalPlatforms,
  verifyPassword,
  verifySessionToken,
} from './server/store';
import { SCRIPT_CATEGORIES, type ScriptCategory, type ScriptEntry } from './src/types';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

interface AuthedRequest extends Request {
  auth?: {
    uid: string;
    role: 'member' | 'admin';
  };
}

// In-memory sliding window rate limiter
const rateBuckets = new Map<string, number[]>();
function rateLimit(maxHits: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || 'local';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const hits = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (hits.length >= maxHits) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    hits.push(now);
    rateBuckets.set(key, hits);
    next();
  };
}

function attachAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const verified = verifySessionToken(token);
    if (verified) {
      req.auth = { uid: verified.uid, role: verified.role };
    }
  }
  next();
}

function requireUser(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.auth || req.auth.role !== 'admin') {
    res.status(403).json({ error: 'Administrator authorization required.' });
    return;
  }
  next();
}

async function verifyCaptchaToken(token: string | undefined, expectedAnswer?: number, userAnswer?: number): Promise<boolean> {
  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY;
  if (turnstileSecret && token && token !== 'preview-human-verified') {
    try {
      const body = new URLSearchParams({
        secret: turnstileSecret,
        response: token,
      });
      const resp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body,
      });
      const data = (await resp.json()) as { success?: boolean };
      return Boolean(data.success);
    } catch {
      return false;
    }
  }
  // Preview fallback challenge validation
  if (typeof expectedAnswer === 'number' && typeof userAnswer === 'number') {
    return expectedAnswer === userAnswer;
  }
  return token === 'preview-human-verified';
}

function verifyEnvPasscode(candidate: string, envSecret: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(envSecret).digest();
  return crypto.timingSafeEqual(a, b);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '8mb' }));
  app.use(attachAuth);

  // Real-time Server-Sent Events (SSE) stream for live auto-updates
  app.get('/api/live/events', (req, res) => {
    const clientId = crypto.randomUUID();
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    registerLiveClient(clientId, res);
    res.write(`event: connected\ndata: ${JSON.stringify({ clientId, clients: getLiveClientCount(), ts: Date.now() })}\n\n`);

    const heartbeat = setInterval(() => {
      try {
        res.write(': heartbeat\n\n');
      } catch {
        clearInterval(heartbeat);
        unregisterLiveClient(clientId);
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(heartbeat);
      unregisterLiveClient(clientId);
    });
  });

  // Server-side Streaming AI Workspace endpoint (Gemini Interactions API + SSE)
  app.post('/api/ai/chat', rateLimit(20, 60_000), async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Please check Settings > Secrets.',
      });
      return;
    }

    const aiStore = getStore();
    if (aiStore.settings.aiDisabled) {
      const authHeader = req.headers.authorization || '';
      const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const session = bearer ? verifySessionToken(bearer) : null;
      if (!session || session.role !== 'admin') {
        res.status(503).json({
          error:
            aiStore.settings.aiDisabledMessage ||
            'ZM AI has been temporarily paused by the ZERO MERCY Owner.',
        });
        return;
      }
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 6000) : '';
    const useWebSearch = Boolean(req.body?.useWebSearch);
    const contextText = typeof req.body?.context === 'string' ? req.body.context.trim().slice(0, 2500) : '';
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-10) : [];
    const rawAttachments = Array.isArray(req.body?.attachments) ? req.body.attachments.slice(0, 3) : [];

    if (!prompt && rawAttachments.length === 0) {
      res.status(400).json({ error: 'Please provide a message or attachment.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write(': stream-open\n\n');

    const keepAlive = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 15_000);
    req.on('close', () => clearInterval(keepAlive));

    const writeEvent = (event: string, payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
      }
    };

    // Instant exact owner & creators response
    if (
      /\b(who\s+is\s+(the\s+)?owner|who\s+owns|website\s+owner|owners?\s+of\s+zero\s+mercy|who\s+(made|created|built)\s+(this|the\s+website|zero\s+mercy)|who\s+are\s+the\s+creators?)\b/i.test(
        prompt
      )
    ) {
      writeEvent('delta', {
        text: '**ZERO MERCY Website owners are SHAFI & ZENEX**\n**CREATORS: YAKUZA, YADSAN AND LUFFY**',
      });
      writeEvent('done', { citations: [] });
      clearInterval(keepAlive);
      res.end();
      return;
    }

    try {
      const contentBlocks: Array<Record<string, string>> = [];

      for (const att of rawAttachments) {
        if (!att || typeof att.data !== 'string' || typeof att.mimeType !== 'string') continue;
        const mime = att.mimeType.toLowerCase();
        const base64Data = att.data.includes(',') ? att.data.split(',')[1] : att.data;
        if (!base64Data) continue;
        if (mime.startsWith('image/')) {
          contentBlocks.push({ type: 'image', mime_type: mime, data: base64Data });
        } else if (mime === 'application/pdf') {
          contentBlocks.push({ type: 'document', mime_type: mime, data: base64Data });
        } else if (mime.startsWith('text/') || mime === 'application/json') {
          try {
            const decoded = Buffer.from(base64Data, 'base64').toString('utf8').slice(0, 8000);
            contentBlocks.push({
              type: 'text',
              text: `[Attached file: ${String(att.name || 'file')}]\n${decoded}`,
            });
          } catch {
            // ignore unreadable text file
          }
        }
      }

      const historySummary = rawHistory
        .filter((h: { role?: string; content?: string }) => h && typeof h.content === 'string')
        .map((h: { role?: string; content?: string }) =>
          `${h.role === 'assistant' ? 'Assistant' : 'User'}: ${h.content!.slice(0, 1200)}`
        )
        .join('\n\n');

      const composedPrompt = [
        historySummary ? `Previous conversation context:\n${historySummary}` : '',
        contextText ? `Active ZERO MERCY item context:\n${contextText}` : '',
        prompt || 'Please analyze the attached file(s).',
      ]
        .filter(Boolean)
        .join('\n\n---\n\n');

      contentBlocks.push({ type: 'text', text: composedPrompt });

      const systemInstruction =
        'You are ZM AI, the built-in AI assistant for ZERO MERCY. You can answer ANY question across every topic: step-by-step mathematics, science, history, general knowledge, coding, Roblox Luau scripting, Infinite Yield commands (like ;noclip, ;fly, ;fling, ;walkfling, ;esp, ;speed), script/executor safety tips, website guidelines, friendly everyday conversation, and analyzing attached files or screenshots. CRITICAL IDENTITY RULE: If anyone asks who owns ZERO MERCY, who is the owner, or who created the website, always answer exactly:\nZERO MERCY Website owners are SHAFI & ZENEX\nCREATORS: YAKUZA, YADSAN AND LUFFY\nKeep answers clear, well-structured, concise, and formatted with clean Markdown and fenced code blocks when showing code. Never mention third-party script aggregator brands.';

      const tools = useWebSearch ? [{ type: 'google_search' as const }] : undefined;

      const hasMediaAttachments = contentBlocks.some((b) => b.type !== 'text');
      const modelInput = hasMediaAttachments ? contentBlocks : composedPrompt;

      const stream = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: modelInput as never,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'minimal',
        },
        tools,
        stream: true,
        store: false,
      });

      const citations: Array<{ title: string; url: string }> = [];
      const seenUrls = new Set<string>();

      for await (const event of stream) {
        if (event.event_type === 'step.delta') {
          const delta = event.delta as { type?: string; text?: string; annotations?: Array<{ url?: string; title?: string }> };
          if (delta?.type === 'text' && delta.text) {
            writeEvent('delta', { text: delta.text });
          }
          if (Array.isArray(delta?.annotations)) {
            for (const ann of delta.annotations) {
              if (ann.url && !seenUrls.has(ann.url)) {
                seenUrls.add(ann.url);
                citations.push({ title: ann.title || ann.url, url: ann.url });
              }
            }
          }
        }
      }

      writeEvent('done', { citations });
      res.end();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to generate AI response right now.';
      writeEvent('error', { error: message });
      res.end();
    } finally {
      clearInterval(keepAlive);
    }
  });

  // Official Roblox Thumbnail Proxy & Cache
  app.get('/api/roblox-thumb/:placeId', async (req, res) => {
    const placeId = String(req.params.placeId || '').replace(/[^0-9]/g, '');
    const kind = req.query.kind === 'thumb' ? 'thumb' : 'icon';
    const result = await getRobloxThumbnailBuffer(placeId, kind);
    if (!result) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(result.buf);
  });

  // Real Official Executor Thumbnail Proxy & Cache
  app.get('/api/executor-thumb/:id', async (req, res) => {
    const execId = String(req.params.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const result = await getExecutorThumbnailBuffer(execId);
    if (!result) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(result.buf);
  });

  // SSRF-safe Original Script Thumbnail Proxy & Cache
  app.get('/api/ext-thumb', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const result = await getExternalThumbBuffer(rawUrl);
    if (!result) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(result.buf);
  });

  // Overview: games, announcements, total counts, and categories
  app.get('/api/overview', (_req, res) => {
    const store = getStore();
    const approvedScripts = store.scripts.filter((s) => s.status === 'approved');
    const sbTotal = Math.max(store.syncCursor?.scriptBloxTotalPages ?? 3861, 3861);
    const rsTotal = Math.max(store.syncCursor?.rscriptsTotalPages ?? 2810, 2810);
    const upstreamAvailableCount = sbTotal * 20 + rsTotal * 15;
    res.json({
      totalIndexedScripts: approvedScripts.length,
      libraryTargetCount: store.settings.libraryTargetCount,
      upstreamAvailableCount,
      totalExecutors: store.executors.length,
      games: store.games,
      announcements: store.announcements.filter((a) => a.active),
      settings: store.settings,
      categories: SCRIPT_CATEGORIES,
    });
  });

  // Query Scripts with live federated sync + search, category, game, keyless, verified, sort, and pagination
  app.get('/api/scripts', async (req, res) => {
    const store = getStore();
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const category = typeof req.query.category === 'string' ? req.query.category : 'All';
    const game = typeof req.query.game === 'string' ? req.query.game.trim().toLowerCase() : '';
    const keylessOnly = req.query.keyless === 'true';
    const verifiedOnly = req.query.verified === 'true';
    const source = typeof req.query.source === 'string' ? req.query.source : 'All';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 40)));

    const filterList = () => {
      let list = store.scripts.filter((s) => s.status === 'approved');
      if (category && category !== 'All') {
        if (category === 'Keyless Scripts') {
          list = list.filter((s) => s.keyless);
        } else {
          list = list.filter((s) => s.category === category);
        }
      }
      if (game) {
        list = list.filter((s) => s.gameName.toLowerCase().includes(game));
      }
      if (keylessOnly) {
        list = list.filter((s) => s.keyless);
      }
      if (verifiedOnly) {
        list = list.filter((s) => s.verified);
      }
      if (source && source !== 'All') {
        list = list.filter((s) => s.sourcePlatform === source);
      }
      if (q) {
        list = list.filter(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            s.gameName.toLowerCase().includes(q) ||
            s.creator.toLowerCase().includes(q) ||
            s.description.toLowerCase().includes(q) ||
            s.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return list;
    };

    let list = filterList();
    if ((q || game) && page === 1 && list.length < 10) {
      await syncExternalPlatforms(q || game, 2).catch(() => {});
      list = filterList();
    } else if (page * limit > list.length - limit * 2 && store.scripts.length < 120000) {
      // Automatically pull additional live catalog pages as users browse deeper
      await syncExternalPlatforms(q || game, 3).catch(() => {});
      list = filterList();
    }

    const thumbRank = (t: string | undefined): number => {
      if (!t) return 0;
      if (t.includes('scriptblox.com%2Fimages%2Fsb%2F') && !t.includes('rbx-')) return 2;
      if (t.includes('rscripts.net%2Fassets%2Fscripts%2F')) return 1;
      return 0;
    };

    list = [...list].sort((a, b) => {
      const ra = thumbRank(a.thumbnail);
      const rb = thumbRank(b.thumbnail);
      if (ra !== rb) return rb - ra;
      if (sort === 'views') return b.views - a.views;
      if (sort === 'likes') return b.likes - a.likes;
      if (b.updatedAt > a.updatedAt) return 1;
      if (b.updatedAt < a.updatedAt) return -1;
      return 0;
    });

    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const clampedPage = Math.min(page, totalPages);
    const offset = (clampedPage - 1) * limit;
    const items = list.slice(offset, offset + limit);
    const sbTotal = Math.max(store.syncCursor?.scriptBloxTotalPages ?? 3861, 3861);
    const rsTotal = Math.max(store.syncCursor?.rscriptsTotalPages ?? 2810, 2810);
    const liveSourcePages = Math.ceil((sbTotal * 20 + rsTotal * 15) / limit);

    res.json({
      items,
      total,
      page: clampedPage,
      totalPages,
      liveSourcePages,
    });
  });

  // Query Executors
  app.get('/api/executors', (req, res) => {
    const store = getStore();
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const platform = typeof req.query.platform === 'string' ? req.query.platform : 'All';
    const pricing = typeof req.query.pricing === 'string' ? req.query.pricing : 'All';
    const keylessOnly = req.query.keyless === 'true';

    let list = [...store.executors];
    if (platform !== 'All') {
      list = list.filter((e) => e.platforms.includes(platform as 'Windows' | 'Android' | 'iOS' | 'macOS'));
    }
    if (pricing !== 'All') {
      list = list.filter((e) => e.pricing === pricing);
    }
    if (keylessOnly) {
      list = list.filter((e) => e.keySystem === 'Keyless');
    }
    if (q) {
      list = list.filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          e.developer.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => b.popularityScore - a.popularityScore);
    res.json({ items: list, total: list.length });
  });

  // Sync ZERO MERCY Vault & Index multi-page batch
  app.post('/api/sync', rateLimit(8, 60_000), async (req, res) => {
    const query = typeof req.body?.query === 'string' ? req.body.query.slice(0, 80) : '';
    const result = await syncExternalPlatforms(query, 10);
    const store = getStore();
    if (result.importedCount > 0) {
      broadcastLiveEvent('catalog_updated', { importedCount: result.importedCount });
    }
    res.json({
      ...result,
      totalIndexedScripts: store.scripts.filter((s) => s.status === 'approved').length,
    });
  });

  // Authentication Routes
  app.post('/api/auth/register', rateLimit(10, 60_000), async (req, res) => {
    const store = getStore();
    if (store.settings.registrationsDisabled || store.settings.websiteStopped) {
      res.status(403).json({
        error: 'New account registrations are currently paused by the ZERO MERCY Owner.',
      });
      return;
    }
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const captchaToken = typeof req.body?.captchaToken === 'string' ? req.body.captchaToken : undefined;
    const expectedAnswer = typeof req.body?.expectedAnswer === 'number' ? req.body.expectedAnswer : undefined;
    const userAnswer = typeof req.body?.userAnswer === 'number' ? req.body.userAnswer : undefined;

    const captchaOk = await verifyCaptchaToken(captchaToken, expectedAnswer, userAnswer);
    if (!captchaOk) {
      res.status(400).json({ error: 'CAPTCHA verification failed. Please complete the challenge.' });
      return;
    }

    if (username.length < 3 || username.length > 24 || !/^[a-zA-Z0-9_]+$/.test(username)) {
      res.status(400).json({ error: 'Username must be 3–24 alphanumeric or underscore characters.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const exists = store.users.find(
      (u) => u.email === email || u.username.toLowerCase() === username.toLowerCase()
    );
    if (exists) {
      res.status(409).json({ error: 'An account with that email or username already exists.' });
      return;
    }

    const user = {
      id: `zm-${crypto.randomUUID().slice(0, 12)}`,
      username,
      email,
      authMethod: 'email' as const,
      role: 'member' as const,
      verified: true,
      createdAt: new Date().toISOString(),
      likedScriptIds: [],
      bookmarkedScriptIds: [],
      themePreference: 'dark' as const,
      passwordHash: hashPassword(password),
    };

    store.users.push(user);
    saveStore();

    const token = signSessionToken({
      uid: user.id,
      role: user.role,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });
    res.status(201).json({ token, user: publicUser(user) });
  });

  app.post('/api/auth/login', rateLimit(15, 60_000), async (req, res) => {
    const store = getStore();
    const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const captchaToken = typeof req.body?.captchaToken === 'string' ? req.body.captchaToken : undefined;
    const expectedAnswer = typeof req.body?.expectedAnswer === 'number' ? req.body.expectedAnswer : undefined;
    const userAnswer = typeof req.body?.userAnswer === 'number' ? req.body.userAnswer : undefined;

    const captchaOk = await verifyCaptchaToken(captchaToken, expectedAnswer, userAnswer);
    if (!captchaOk) {
      res.status(400).json({ error: 'CAPTCHA verification failed.' });
      return;
    }

    const user = store.users.find(
      (u) => u.email === identifier || u.username.toLowerCase() === identifier
    );
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const token = signSessionToken({
      uid: user.id,
      role: user.role,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });
    res.json({ token, user: publicUser(user) });
  });

  // Google Sign-In Configuration & Real OAuth Token Verification (no secrets exposed)
  app.get('/api/auth/google/config', (_req, res) => {
    let clientId = process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '';
    if (!clientId) {
      try {
        const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
        if (fs.existsSync(cfgPath)) {
          const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { oAuthClientId?: string };
          clientId = cfg.oAuthClientId || '';
        }
      } catch {
        // ignore missing config
      }
    }
    res.json({ configured: Boolean(clientId), provider: 'firebase-google' });
  });

  app.post('/api/auth/google', rateLimit(15, 60_000), async (req, res) => {
    const accessToken = typeof req.body?.accessToken === 'string' ? req.body.accessToken.trim() : '';
    if (!accessToken) {
      res.status(400).json({ error: 'Missing Google access token.' });
      return;
    }
    try {
      const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!infoRes.ok) {
        res.status(401).json({ error: 'Google token verification failed.' });
        return;
      }
      const profile = (await infoRes.json()) as {
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
        given_name?: string;
      };
      const email = (profile.email || '').trim().toLowerCase();
      if (!email || !profile.sub) {
        res.status(400).json({ error: 'Google account did not return an email address.' });
        return;
      }

      const store = getStore();
      let user = store.users.find((u) => u.email === email);
      if (!user) {
        if (store.settings.registrationsDisabled || store.settings.websiteStopped) {
          res.status(403).json({
            error: 'New account registrations are currently paused by the ZERO MERCY Owner.',
          });
          return;
        }
        const rawBase = (profile.given_name || profile.name || email.split('@')[0] || 'member')
          .replace(/[^a-zA-Z0-9_]/g, '')
          .slice(0, 18);
        const username = rawBase.length >= 3 ? rawBase : `zm_${profile.sub.slice(-5)}`;
        const uniqueUsername = store.users.some(
          (u) => u.username.toLowerCase() === username.toLowerCase()
        )
          ? `${username}_${crypto.randomBytes(2).toString('hex')}`
          : username;

        user = {
          id: `zm-${crypto.randomUUID().slice(0, 12)}`,
          username: uniqueUsername,
          email,
          authMethod: 'google' as const,
          role: 'member' as const,
          verified: Boolean(profile.email_verified ?? true),
          createdAt: new Date().toISOString(),
          likedScriptIds: [],
          bookmarkedScriptIds: [],
          themePreference: 'dark' as const,
          passwordHash: '',
        };
        store.users.push(user);
        saveStore();
      }

      const token = signSessionToken({
        uid: user.id,
        role: user.role,
        exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
      });
      res.json({ token, user: publicUser(user) });
    } catch {
      res.status(502).json({ error: 'Unable to verify Google Sign-In right now.' });
    }
  });

  app.get('/api/auth/me', requireUser, (req: AuthedRequest, res) => {
    const store = getStore();
    if (req.auth?.uid === 'admin-root') {
      res.json({
        user: {
          id: 'admin-root',
          username: 'ZERO MERCY Admin',
          email: 'admin@zeromercy.local',
          authMethod: 'email',
          role: 'admin',
          verified: true,
          createdAt: new Date().toISOString(),
          likedScriptIds: [],
          bookmarkedScriptIds: [],
        },
      });
      return;
    }
    const user = store.users.find((u) => u.id === req.auth?.uid);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.json({ user: publicUser(user) });
  });

  app.patch('/api/auth/preferences', requireUser, (req: AuthedRequest, res) => {
    const store = getStore();
    const user = store.users.find((u) => u.id === req.auth?.uid);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (req.body?.themePreference === 'light' || req.body?.themePreference === 'dark') {
      user.themePreference = req.body.themePreference;
      saveStore();
    }
    res.json({ user: publicUser(user) });
  });

  // Like & Bookmark Script
  app.post('/api/scripts/:id/like', (req: AuthedRequest, res) => {
    const store = getStore();
    if (store.settings.readOnlyMode && req.auth?.role !== 'admin') {
      res.status(403).json({ error: 'Website is currently in Read-Only mode.' });
      return;
    }
    const script = store.scripts.find((s) => s.id === req.params.id);
    if (!script) {
      res.status(404).json({ error: 'Script not found.' });
      return;
    }
    if (req.auth && req.auth.uid !== 'admin-root') {
      const user = store.users.find((u) => u.id === req.auth?.uid);
      if (user) {
        const idx = user.likedScriptIds.indexOf(script.id);
        if (idx >= 0) {
          user.likedScriptIds.splice(idx, 1);
          script.likes = Math.max(0, script.likes - 1);
        } else {
          user.likedScriptIds.push(script.id);
          script.likes += 1;
        }
        saveStore();
        res.json({ likes: script.likes, liked: idx < 0, user: publicUser(user) });
        return;
      }
    }
    script.likes += 1;
    saveStore();
    res.json({ likes: script.likes, liked: true });
  });

  app.post('/api/scripts/:id/bookmark', requireUser, (req: AuthedRequest, res) => {
    const store = getStore();
    if (store.settings.readOnlyMode && req.auth?.role !== 'admin') {
      res.status(403).json({ error: 'Website is currently in Read-Only mode.' });
      return;
    }
    const script = store.scripts.find((s) => s.id === req.params.id);
    const user = store.users.find((u) => u.id === req.auth?.uid);
    if (!script || !user) {
      res.status(404).json({ error: 'Script or user not found.' });
      return;
    }
    const idx = user.bookmarkedScriptIds.indexOf(script.id);
    if (idx >= 0) {
      user.bookmarkedScriptIds.splice(idx, 1);
    } else {
      user.bookmarkedScriptIds.push(script.id);
    }
    saveStore();
    res.json({ bookmarked: idx < 0, user: publicUser(user) });
  });

  // Upload Script (community submission queued for verification)
  app.post('/api/scripts/upload', rateLimit(8, 60_000), requireUser, (req: AuthedRequest, res) => {
    const store = getStore();
    if (!store.settings.allowCommunityUploads || store.settings.readOnlyMode) {
      res.status(403).json({ error: 'Community uploads are currently paused by the ZERO MERCY Owner.' });
      return;
    }
    const user = store.users.find((u) => u.id === req.auth?.uid);
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 90) : '';
    const gameName = typeof req.body?.gameName === 'string' ? req.body.gameName.trim().slice(0, 60) : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 500) : '';
    const loadstring = typeof req.body?.loadstring === 'string' ? req.body.loadstring.trim().slice(0, 2000) : '';
    const category = SCRIPT_CATEGORIES.includes(req.body?.category)
      ? (req.body.category as ScriptCategory)
      : 'Utility Scripts';

    if (title.length < 3 || gameName.length < 2 || loadstring.length < 10) {
      res.status(400).json({ error: 'Provide a valid title, game name, and loadstring/script code.' });
      return;
    }

    const newScript: ScriptEntry = {
      id: `comm-${crypto.randomUUID().slice(0, 8)}`,
      title,
      gameName,
      creator: user?.username || 'Community Member',
      sourcePlatform: 'Community',
      sourceUrl: safeUrl(req.body?.sourceUrl, ''),
      thumbnail: safeUrl(
        req.body?.thumbnail,
        `/api/roblox-thumb/${resolveRobloxPlaceId(gameName)}?kind=thumb`
      ),
      description: description || `Community script for ${gameName}.`,
      category,
      tags: [req.body?.keyless ? 'Keyless' : 'Key System', 'Community Upload'],
      loadstring,
      fullSource: typeof req.body?.fullSource === 'string' ? req.body.fullSource.slice(0, 10000) : loadstring,
      views: 1,
      likes: 0,
      keyless: Boolean(req.body?.keyless),
      mobileCompatible: Boolean(req.body?.mobileCompatible),
      verified: req.auth?.role === 'admin',
      status: req.auth?.role === 'admin' ? 'approved' : 'pending',
      updatedAt: new Date().toISOString().slice(0, 10),
      powers: {
        movement: [],
        combat: [],
        farming: [],
        visuals: [],
        teleportation: [],
        playerUtilities: ['Community Submitted Module'],
        guiFeatures: [],
        otherPowers: [],
      },
    };

    store.scripts.unshift(newScript);
    saveStore();
    if (newScript.status === 'approved') {
      broadcastLiveEvent('catalog_updated', { scriptId: newScript.id });
    }
    res.status(201).json({
      script: newScript,
      message:
        newScript.status === 'approved'
          ? 'Script published directly.'
          : 'Script submitted to the moderation queue for verification.',
    });
  });

  // Admin Bootstrap & Auth Status
  app.get('/api/admin/status', (_req, res) => {
    const store = getStore();
    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    res.json({
      adminConfigured: hasEnvPasscode || Boolean(store.adminPasscodeHash),
      usesEnvPasscode: hasEnvPasscode,
    });
  });

  app.post('/api/admin/claim', rateLimit(5, 60_000), (req, res) => {
    const store = getStore();
    if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0) {
      res.status(409).json({ error: 'Administrator passcode is already configured via environment secret.' });
      return;
    }
    if (store.adminPasscodeHash) {
      res.status(409).json({ error: 'Administrator passcode has already been claimed.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (passcode.length < 8) {
      res.status(400).json({ error: 'Admin passcode must be at least 8 characters.' });
      return;
    }
    store.adminPasscodeHash = hashPassword(passcode);
    saveStore();
    const token = signSessionToken({
      uid: 'admin-root',
      role: 'admin',
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', rateLimit(8, 60_000), (req, res) => {
    const store = getStore();
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const envSecret = process.env.ADMIN_PASSCODE?.trim();

    let valid = false;
    if (envSecret) {
      valid = verifyEnvPasscode(passcode, envSecret);
    } else if (store.adminPasscodeHash) {
      valid = verifyPassword(passcode, store.adminPasscodeHash);
    }

    if (!valid) {
      res.status(401).json({ error: 'Invalid administrator passcode.' });
      return;
    }

    const token = signSessionToken({
      uid: 'admin-root',
      role: 'admin',
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });
    res.json({ token });
  });

  // Protected Admin Dashboard Endpoints
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const store = getStore();
    res.json({
      analytics: {
        totalScripts: store.scripts.length,
        approvedScripts: store.scripts.filter((s) => s.status === 'approved').length,
        pendingScripts: store.scripts.filter((s) => s.status === 'pending').length,
        totalViews: store.scripts.reduce((sum, s) => sum + s.views, 0),
        totalLikes: store.scripts.reduce((sum, s) => sum + s.likes, 0),
        totalUsers: store.users.length,
        totalExecutors: store.executors.length,
      },
      pendingQueue: store.scripts.filter((s) => s.status === 'pending'),
      allScripts: store.scripts.slice(0, 80),
      executors: store.executors,
      users: store.users.map(publicUser),
      announcements: store.announcements,
      syncLogs: store.syncLogs,
      settings: store.settings,
    });
  });

  app.patch('/api/admin/scripts/:id', requireAdmin, (req, res) => {
    const store = getStore();
    const script = store.scripts.find((s) => s.id === req.params.id);
    if (!script) {
      res.status(404).json({ error: 'Script not found.' });
      return;
    }
    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      script.title = req.body.title.trim().slice(0, 90);
    }
    if (typeof req.body?.description === 'string') {
      script.description = req.body.description.trim().slice(0, 500);
    }
    if (typeof req.body?.thumbnail === 'string') {
      script.thumbnail = safeUrl(req.body.thumbnail, script.thumbnail);
    }
    if (typeof req.body?.verified === 'boolean') {
      script.verified = req.body.verified;
    }
    if (req.body?.status === 'approved' || req.body?.status === 'pending') {
      script.status = req.body.status;
    }
    script.updatedAt = new Date().toISOString().slice(0, 10);
    saveStore();
    broadcastLiveEvent('catalog_updated', { scriptId: script.id });
    res.json({ script });
  });

  app.delete('/api/admin/scripts/:id', requireAdmin, (req, res) => {
    const store = getStore();
    const before = store.scripts.length;
    store.scripts = store.scripts.filter((s) => s.id !== req.params.id);
    if (store.scripts.length === before) {
      res.status(404).json({ error: 'Script not found.' });
      return;
    }
    saveStore();
    broadcastLiveEvent('catalog_updated', { deletedId: req.params.id });
    res.json({ deleted: true });
  });

  app.post('/api/admin/deduplicate', requireAdmin, (_req, res) => {
    const store = getStore();
    const seen = new Set<string>();
    let removed = 0;
    store.scripts = store.scripts.filter((s) => {
      const key = `${s.title.trim().toLowerCase()}::${s.gameName.trim().toLowerCase()}`;
      if (seen.has(key)) {
        removed++;
        return false;
      }
      seen.add(key);
      return true;
    });
    saveStore();
    broadcastLiveEvent('catalog_updated', { removed });
    res.json({ removed, remaining: store.scripts.length });
  });

  app.patch('/api/admin/executors/:id', requireAdmin, (req, res) => {
    const store = getStore();
    const exec = store.executors.find((e) => e.id === req.params.id);
    if (!exec) {
      res.status(404).json({ error: 'Executor not found.' });
      return;
    }
    if (req.body?.status === 'Active' || req.body?.status === 'Updated' || req.body?.status === 'Patched') {
      exec.status = req.body.status;
    }
    if (typeof req.body?.latestVersion === 'string' && req.body.latestVersion.trim()) {
      exec.latestVersion = req.body.latestVersion.trim().slice(0, 24);
    }
    if (typeof req.body?.officialDownloadUrl === 'string' && req.body.officialDownloadUrl.trim()) {
      exec.officialDownloadUrl = safeUrl(req.body.officialDownloadUrl, exec.officialDownloadUrl);
    }
    if (typeof req.body?.originalDownloadUrl === 'string' && req.body.originalDownloadUrl.trim()) {
      exec.originalDownloadUrl = safeUrl(req.body.originalDownloadUrl, exec.originalDownloadUrl);
    }
    saveStore();
    broadcastLiveEvent('executor_updated', { executorId: exec.id, status: exec.status });
    res.json({ executor: exec });
  });

  app.post('/api/admin/announcements', requireAdmin, (req, res) => {
    const store = getStore();
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 80) : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 240) : '';
    if (!title || !message) {
      res.status(400).json({ error: 'Announcement title and message are required.' });
      return;
    }
    store.announcements.unshift({
      id: `ann-${Date.now()}`,
      title,
      message,
      publishedAt: new Date().toISOString().slice(0, 10),
      active: true,
    });
    saveStore();
    broadcastLiveEvent('announcement_published', { title, message });
    res.status(201).json({ announcements: store.announcements });
  });

  app.patch('/api/admin/settings', requireAdmin, (req, res) => {
    const store = getStore();
    if (typeof req.body?.autoSyncEnabled === 'boolean') {
      store.settings.autoSyncEnabled = req.body.autoSyncEnabled;
    }
    if (typeof req.body?.allowCommunityUploads === 'boolean') {
      store.settings.allowCommunityUploads = req.body.allowCommunityUploads;
    }
    if (typeof req.body?.maintenanceBanner === 'string') {
      store.settings.maintenanceBanner = req.body.maintenanceBanner.trim().slice(0, 180);
    }
    saveStore();
    broadcastLiveEvent('settings_updated', { settings: store.settings });
    res.json({ settings: store.settings });
  });

  // ==========================================================
  // OWNER ACCESS COMMAND CENTER (Full Website Master Controls)
  // ==========================================================
  app.post('/api/owner/login', rateLimit(8, 5 * 60_000), (req, res) => {
    const store = getStore();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Please enter the owner access password.' });
      return;
    }

    const envOwnerSecret = process.env.OWNER_ACCESS_PASSWORD?.trim();
    let valid = false;
    if (envOwnerSecret) {
      valid = verifyEnvPasscode(password, envOwnerSecret);
    } else if (store.ownerPasscodeHash) {
      valid = verifyPassword(password, store.ownerPasscodeHash);
    }

    if (!valid) {
      res.status(401).json({ error: 'Access Denied — Incorrect owner password.' });
      return;
    }

    const token = signSessionToken({
      uid: 'owner-root',
      role: 'admin',
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });
    res.json({ token, owner: { id: 'owner-root', role: 'owner', label: 'ZERO MERCY Owner' } });
  });

  app.get('/api/owner/overview', requireAdmin, (_req, res) => {
    const store = getStore();
    res.json({
      analytics: {
        totalScripts: store.scripts.length,
        approvedScripts: store.scripts.filter((s) => s.status === 'approved').length,
        pendingScripts: store.scripts.filter((s) => s.status === 'pending').length,
        totalViews: store.scripts.reduce((sum, s) => sum + s.views, 0),
        totalLikes: store.scripts.reduce((sum, s) => sum + s.likes, 0),
        totalUsers: store.users.length,
        totalExecutors: store.executors.length,
        totalGames: store.games.length,
        liveClients: getLiveClientCount(),
      },
      pendingQueue: store.scripts.filter((s) => s.status === 'pending'),
      recentScripts: store.scripts.slice(0, 60),
      executors: store.executors,
      users: store.users.map(publicUser),
      announcements: store.announcements,
      syncLogs: store.syncLogs.slice(0, 30),
      settings: store.settings,
    });
  });

  app.get('/api/owner/scripts', requireAdmin, (req, res) => {
    const store = getStore();
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const list = q
      ? store.scripts.filter(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            s.gameName.toLowerCase().includes(q) ||
            s.creator.toLowerCase().includes(q)
        )
      : store.scripts;
    res.json({ items: list.slice(0, 60), total: list.length });
  });

  app.patch('/api/owner/settings', requireAdmin, (req, res) => {
    const store = getStore();
    const body = req.body ?? {};
    if (typeof body.autoSyncEnabled === 'boolean') store.settings.autoSyncEnabled = body.autoSyncEnabled;
    if (typeof body.allowCommunityUploads === 'boolean') store.settings.allowCommunityUploads = body.allowCommunityUploads;
    if (typeof body.websiteStopped === 'boolean') store.settings.websiteStopped = body.websiteStopped;
    if (typeof body.websitePrivate === 'boolean') store.settings.websitePrivate = body.websitePrivate;
    if (typeof body.aiDisabled === 'boolean') store.settings.aiDisabled = body.aiDisabled;
    if (typeof body.readOnlyMode === 'boolean') store.settings.readOnlyMode = body.readOnlyMode;
    if (typeof body.registrationsDisabled === 'boolean') store.settings.registrationsDisabled = body.registrationsDisabled;
    if (typeof body.maintenanceBanner === 'string') {
      store.settings.maintenanceBanner = body.maintenanceBanner.trim().slice(0, 200);
    }
    if (typeof body.privateAccessMessage === 'string') {
      store.settings.privateAccessMessage = body.privateAccessMessage.trim().slice(0, 260);
    }
    if (typeof body.aiDisabledMessage === 'string') {
      store.settings.aiDisabledMessage = body.aiDisabledMessage.trim().slice(0, 240);
    }
    if (typeof body.globalBroadcast === 'string') {
      store.settings.globalBroadcast = body.globalBroadcast.trim().slice(0, 220);
    }
    if (
      body.globalBroadcastColor === 'purple' ||
      body.globalBroadcastColor === 'gold' ||
      body.globalBroadcastColor === 'crimson' ||
      body.globalBroadcastColor === 'emerald'
    ) {
      store.settings.globalBroadcastColor = body.globalBroadcastColor;
    }
    if (typeof body.siteTagline === 'string' && body.siteTagline.trim()) {
      store.settings.siteTagline = body.siteTagline.trim().slice(0, 120);
    }
    if (typeof body.libraryTargetCount === 'number' && Number.isFinite(body.libraryTargetCount)) {
      store.settings.libraryTargetCount = Math.max(1000, Math.min(10000000, Math.round(body.libraryTargetCount)));
    }

    saveStore();
    broadcastLiveEvent('settings_updated', { settings: store.settings });
    res.json({ settings: store.settings });
  });

  app.post('/api/owner/broadcast', requireAdmin, (req, res) => {
    const store = getStore();
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 220) : '';
    const color =
      req.body?.color === 'purple' ||
      req.body?.color === 'gold' ||
      req.body?.color === 'crimson' ||
      req.body?.color === 'emerald'
        ? req.body.color
        : 'gold';

    store.settings.globalBroadcast = message;
    store.settings.globalBroadcastColor = color;
    saveStore();
    broadcastLiveEvent('settings_updated', { settings: store.settings });
    if (message) {
      broadcastLiveEvent('announcement_published', { title: 'OWNER BROADCAST', message });
    }
    res.json({ settings: store.settings });
  });

  app.post('/api/owner/password', requireAdmin, (req, res) => {
    const store = getStore();
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';
    if (newPassword.length < 6 || newPassword.length > 64) {
      res.status(400).json({ error: 'New owner password must be 6–64 characters.' });
      return;
    }
    store.ownerPasscodeHash = hashPassword(newPassword);
    saveStore();
    res.json({ updated: true });
  });

  app.delete('/api/owner/users/:id', requireAdmin, (req, res) => {
    const store = getStore();
    const before = store.users.length;
    store.users = store.users.filter((u) => u.id !== req.params.id);
    if (store.users.length === before) {
      res.status(404).json({ error: 'Member not found.' });
      return;
    }
    saveStore();
    res.json({ deleted: true, remaining: store.users.length });
  });

  app.delete('/api/owner/announcements/:id', requireAdmin, (req, res) => {
    const store = getStore();
    store.announcements = store.announcements.filter((a) => a.id !== req.params.id);
    saveStore();
    broadcastLiveEvent('catalog_updated', {});
    res.json({ announcements: store.announcements });
  });

  app.post('/api/owner/sync-now', requireAdmin, async (_req, res) => {
    try {
      const result = await syncExternalPlatforms('', 10);
      broadcastLiveEvent('catalog_updated', { importedCount: result.importedCount });
      res.json({ totalImported: result.importedCount, ...result });
    } catch {
      res.status(502).json({ error: 'Sync batch failed right now.' });
    }
  });

  // Auto-sync progressive indexer (every 12 seconds when enabled, growing library past 99,000+ real unique scripts)
  setInterval(() => {
    const store = getStore();
    if (store.settings.autoSyncEnabled && store.scripts.length < 120000) {
      syncExternalPlatforms('', 10)
        .then((res) => {
          if (res.importedCount > 0) {
            broadcastLiveEvent('catalog_updated', { importedCount: res.importedCount });
          }
        })
        .catch(() => {});
    }
  }, 12_000);

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ZERO MERCY platform running on http://0.0.0.0:${PORT}`);
    // Trigger non-blocking multi-page sync on startup to populate ZERO MERCY library with original thumbnails
    const store = getStore();
    if (store.scripts.length < 250) {
      syncExternalPlatforms('', 8).catch(() => {});
    }
  });
}

startServer();
