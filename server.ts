import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'workspace.json');
const TAKIP_SEED_FILE = path.resolve(process.cwd(), 'public', 'assets', 'aistudio', 'takip_4c5d0a61');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface AuthRecord {
  username: string;
  passwordHash: string;
}

interface StudentRow {
  id: string;
  name: string;
  scores: string[];
}

interface StudentsData {
  columns: string[];
  rows: StudentRow[];
}

interface ArchiveItem {
  id: string;
  title: string;
  category: string;
  createdAt: string;
  imageDataUrl: string;
}

interface NoteItem {
  id: string;
  title: string;
  content: string;
  date: string;
  category: string;
  pinned: boolean;
  updatedAt: string;
}

interface WorkspaceLinks {
  trackingUrl: string;
  archiveUrl: string;
  gamesUrl: string;
}

interface WorkspaceStore {
  auth: AuthRecord | null;
  links: WorkspaceLinks;
  students: StudentsData;
  archive: ArchiveItem[];
  notes: NoteItem[];
}

interface AuthenticatedRequest extends Request {
  teacherUsername?: string;
}

function capitalizeWord(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toLocaleUpperCase('tr-TR') + trimmed.slice(1);
}

function loadInitialStudentsFromCsv(): StudentsData {
  const fallback: StudentsData = {
    columns: ['1.', '2.', '3.', '4.'],
    rows: [
      { id: crypto.randomUUID(), name: 'Mehmet', scores: ['', '', '', ''] },
      { id: crypto.randomUUID(), name: 'Ali', scores: ['', '', '', ''] },
      { id: crypto.randomUUID(), name: 'Cem', scores: ['', '', '', ''] },
    ],
  };

  try {
    if (!fs.existsSync(TAKIP_SEED_FILE)) {
      return fallback;
    }
    const raw = fs.readFileSync(TAKIP_SEED_FILE, 'utf8').replace(/^\uFEFF/, '');
    const lines = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (lines.length === 0) {
      return fallback;
    }

    const headerParts = lines[0].split(',').map((col) => col.trim());
    const columns = headerParts.slice(1).filter((col) => col.length > 0);
    if (columns.length === 0) {
      return fallback;
    }

    const rows: StudentRow[] = [];
    for (let i = 1; i < lines.length; i += 1) {
      const cells = lines[i].split(',').map((cell) => cell.trim());
      const rawName = cells[0] || '';
      if (!rawName) continue;
      const scores = columns.map((_, idx) => cells[idx + 1] ?? '');
      rows.push({
        id: crypto.randomUUID(),
        name: capitalizeWord(rawName),
        scores,
      });
    }

    return rows.length > 0 ? { columns, rows } : fallback;
  } catch {
    return fallback;
  }
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readStore(): WorkspaceStore {
  ensureDataDir();
  if (!fs.existsSync(DATA_FILE)) {
    const initial: WorkspaceStore = {
      auth: null,
      links: {
        trackingUrl: '',
        archiveUrl: '',
        gamesUrl: 'https://byf1a.my.canva.site/',
      },
      students: loadInitialStudentsFromCsv(),
      archive: [],
      notes: [],
    };
    writeStore(initial);
    return initial;
  }

  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  const parsed = JSON.parse(raw) as Partial<WorkspaceStore>;
  return {
    auth: parsed.auth ?? null,
    links: {
      trackingUrl: typeof parsed.links?.trackingUrl === 'string' ? parsed.links.trackingUrl : '',
      archiveUrl: typeof parsed.links?.archiveUrl === 'string' ? parsed.links.archiveUrl : '',
      gamesUrl:
        typeof parsed.links?.gamesUrl === 'string'
          ? parsed.links.gamesUrl
          : 'https://byf1a.my.canva.site/',
    },
    students: parsed.students ?? loadInitialStudentsFromCsv(),
    archive: Array.isArray(parsed.archive) ? parsed.archive : [],
    notes: Array.isArray(parsed.notes) ? parsed.notes : [],
  };
}

function writeStore(store: WorkspaceStore): void {
  ensureDataDir();
  const tempFile = `${DATA_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tempFile, DATA_FILE);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (derivedBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, originalBuf);
}

function safeTextMatch(input: string, expected: string): boolean {
  const inputHash = crypto.createHash('sha256').update(input).digest();
  const expectedHash = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(inputHash, expectedHash);
}

function getEnvCredentials(): { username: string; password: string } | null {
  const username = process.env.TEACHER_USERNAME?.trim();
  const password = process.env.TEACHER_PASSWORD;
  if (username && password && password.length > 0) {
    return { username, password };
  }
  return null;
}

function signSessionToken(username: string): string {
  const payload = {
    username,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function verifySessionToken(token: string): { username: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig);
  const expectedBuf = Buffer.from(expectedSig);
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as {
      username?: string;
      exp?: number;
    };
    if (!decoded.username || typeof decoded.exp !== 'number') return null;
    if (decoded.exp <= Date.now()) return null;
    return { username: decoded.username };
  } catch {
    return null;
  }
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Oturum doğrulaması gerekli.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const verified = verifySessionToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Oturum süresi doldu veya geçersiz. Lütfen yeniden giriş yapın.' });
    return;
  }
  req.teacherUsername = verified.username;
  next();
}

function isValidHttpUrl(value: string): boolean {
  if (value === '') return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidImageDataUrl(value: string): boolean {
  if (typeof value !== 'string') return false;
  if (value.length > 5_500_000) return false;
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value);
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const envCreds = getEnvCredentials();
    const store = readStore();
    const initialized = Boolean(envCreds || store.auth);
    res.json({
      initialized,
      envConfigured: Boolean(envCreds),
    });
  });

  app.post('/api/auth/setup', (req: Request, res: Response) => {
    const envCreds = getEnvCredentials();
    const store = readStore();
    if (envCreds || store.auth) {
      res.status(409).json({ error: 'Öğretmen hesabı zaten tanımlanmış.' });
      return;
    }

    const body = req.body as { username?: unknown; password?: unknown };
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (username.length < 2 || username.length > 64) {
      res.status(400).json({ error: 'Kullanıcı adı 2 ile 64 karakter arasında olmalıdır.' });
      return;
    }
    if (password.length < 4 || password.length > 128) {
      res.status(400).json({ error: 'Şifre en az 4 karakter olmalıdır.' });
      return;
    }

    store.auth = {
      username,
      passwordHash: hashPassword(password),
    };
    writeStore(store);

    const token = signSessionToken(username);
    res.status(201).json({ token, username });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = req.body as { username?: unknown; password?: unknown };
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Kullanıcı adı ve şifre gereklidir.' });
      return;
    }

    const envCreds = getEnvCredentials();
    if (envCreds) {
      const userOk = safeTextMatch(username, envCreds.username);
      const passOk = safeTextMatch(password, envCreds.password);
      if (!userOk || !passOk) {
        res.status(401).json({ error: 'Kullanıcı adı veya şifre hatalı.' });
        return;
      }
      const token = signSessionToken(envCreds.username);
      res.json({ token, username: envCreds.username });
      return;
    }

    const store = readStore();
    if (!store.auth) {
      res.status(400).json({ error: 'Önce ilk kurulum hesabını oluşturmalısınız.' });
      return;
    }

    const userOk = safeTextMatch(username, store.auth.username);
    const passOk = verifyPasswordHash(password, store.auth.passwordHash);
    if (!userOk || !passOk) {
      res.status(401).json({ error: 'Kullanıcı adı veya şifre hatalı.' });
      return;
    }

    const token = signSessionToken(store.auth.username);
    res.json({ token, username: store.auth.username });
  });

  app.get('/api/workspace', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const store = readStore();
    res.json({
      username: req.teacherUsername,
      links: store.links,
      students: store.students,
      archive: store.archive,
      notes: store.notes,
    });
  });

  app.put('/api/workspace/links', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as { trackingUrl?: unknown; archiveUrl?: unknown; gamesUrl?: unknown };
    const store = readStore();

    const nextTracking =
      typeof body.trackingUrl === 'string' ? body.trackingUrl.trim() : store.links.trackingUrl;
    const nextArchive =
      typeof body.archiveUrl === 'string' ? body.archiveUrl.trim() : store.links.archiveUrl;
    const nextGames =
      typeof body.gamesUrl === 'string' ? body.gamesUrl.trim() : store.links.gamesUrl;

    if (!isValidHttpUrl(nextTracking) || !isValidHttpUrl(nextArchive) || !isValidHttpUrl(nextGames)) {
      res.status(400).json({ error: 'Bağlantılar yalnızca http:// veya https:// ile başlamalıdır.' });
      return;
    }

    store.links = {
      trackingUrl: nextTracking,
      archiveUrl: nextArchive,
      gamesUrl: nextGames,
    };
    writeStore(store);
    res.json({ links: store.links });
  });

  app.put('/api/workspace/students', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as { columns?: unknown; rows?: unknown };
    if (!Array.isArray(body.columns) || !Array.isArray(body.rows)) {
      res.status(400).json({ error: 'Geçersiz öğrenci takip tablosu biçimi.' });
      return;
    }
    if (body.columns.length === 0 || body.columns.length > 20 || body.rows.length > 300) {
      res.status(400).json({ error: 'Sütun veya öğrenci sayısı sınırı aşıldı.' });
      return;
    }

    const columns = body.columns.map((c) => String(c ?? '').trim().slice(0, 40) || 'Değerlendirme');
    const rows: StudentRow[] = [];
    for (const item of body.rows) {
      if (!item || typeof item !== 'object') continue;
      const rowObj = item as { id?: unknown; name?: unknown; scores?: unknown };
      const id = typeof rowObj.id === 'string' && rowObj.id.trim() ? rowObj.id.trim() : crypto.randomUUID();
      const name = typeof rowObj.name === 'string' ? rowObj.name.trim().slice(0, 80) : '';
      if (!name) continue;
      const rawScores = Array.isArray(rowObj.scores) ? rowObj.scores : [];
      const scores = columns.map((_, idx) => String(rawScores[idx] ?? '').trim().slice(0, 40));
      rows.push({ id, name, scores });
    }

    const store = readStore();
    store.students = { columns, rows };
    writeStore(store);
    res.json({ students: store.students });
  });

  app.post('/api/workspace/archive', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as { title?: unknown; category?: unknown; imageDataUrl?: unknown };
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
    const category = typeof body.category === 'string' ? body.category.trim().slice(0, 40) : 'Yapay Zeka';
    const imageDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl.trim() : '';

    if (!title) {
      res.status(400).json({ error: 'Görsel başlığı gereklidir.' });
      return;
    }
    if (!isValidImageDataUrl(imageDataUrl)) {
      res.status(400).json({ error: 'Yalnızca PNG, JPEG, WEBP veya GIF görselleri yüklenebilir (maks. 4 MB).' });
      return;
    }

    const store = readStore();
    if (store.archive.length >= 80) {
      res.status(400).json({ error: 'Arşiv öğe sınırı (80) doldu.' });
      return;
    }

    const newItem: ArchiveItem = {
      id: crypto.randomUUID(),
      title,
      category: category || 'Yapay Zeka',
      createdAt: new Date().toISOString(),
      imageDataUrl,
    };
    store.archive.unshift(newItem);
    writeStore(store);
    res.status(201).json({ item: newItem });
  });

  app.delete('/api/workspace/archive/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;
    const store = readStore();
    const before = store.archive.length;
    store.archive = store.archive.filter((item) => item.id !== id);
    if (store.archive.length === before) {
      res.status(404).json({ error: 'Arşiv öğesi bulunamadı.' });
      return;
    }
    writeStore(store);
    res.json({ deletedId: id });
  });

  app.post('/api/workspace/notes', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as {
      title?: unknown;
      content?: unknown;
      date?: unknown;
      category?: unknown;
      pinned?: unknown;
    };
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
    const content = typeof body.content === 'string' ? body.content.trim().slice(0, 4000) : '';
    const date =
      typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? body.date
        : new Date().toISOString().slice(0, 10);
    const category = typeof body.category === 'string' ? body.category.trim().slice(0, 40) : 'Genel';
    const pinned = Boolean(body.pinned);

    if (!title && !content) {
      res.status(400).json({ error: 'Not başlığı veya içeriği boş olamaz.' });
      return;
    }

    const newNote: NoteItem = {
      id: crypto.randomUUID(),
      title: title || 'Başlıksız Not',
      content,
      date,
      category: category || 'Genel',
      pinned,
      updatedAt: new Date().toISOString(),
    };

    const store = readStore();
    store.notes.unshift(newNote);
    writeStore(store);
    res.status(201).json({ note: newNote });
  });

  app.patch('/api/workspace/notes/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;
    const body = req.body as {
      title?: unknown;
      content?: unknown;
      date?: unknown;
      category?: unknown;
      pinned?: unknown;
    };

    const store = readStore();
    const target = store.notes.find((n) => n.id === id);
    if (!target) {
      res.status(404).json({ error: 'Not bulunamadı.' });
      return;
    }

    if (typeof body.title === 'string') target.title = body.title.trim().slice(0, 120) || 'Başlıksız Not';
    if (typeof body.content === 'string') target.content = body.content.trim().slice(0, 4000);
    if (typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)) target.date = body.date;
    if (typeof body.category === 'string') target.category = body.category.trim().slice(0, 40) || 'Genel';
    if (typeof body.pinned === 'boolean') target.pinned = body.pinned;
    target.updatedAt = new Date().toISOString();

    writeStore(store);
    res.json({ note: target });
  });

  app.delete('/api/workspace/notes/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;
    const store = readStore();
    const before = store.notes.length;
    store.notes = store.notes.filter((n) => n.id !== id);
    if (store.notes.length === before) {
      res.status(404).json({ error: 'Not bulunamadı.' });
      return;
    }
    writeStore(store);
    res.json({ deletedId: id });
  });

  app.use('/assets', express.static(path.resolve(process.cwd(), 'public', 'assets')));

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*path}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
