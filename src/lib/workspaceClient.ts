import type {
  ArchiveItem,
  AuthStatus,
  NoteItem,
  StudentsData,
  WorkspaceData,
  WorkspaceLinks,
} from '../types/workspace';

export type BackendMode = 'server' | 'local';

interface LocalAuthRecord {
  username: string;
  salt: string;
  passwordHash: string;
}

interface LocalStore {
  auth: LocalAuthRecord | null;
  links: WorkspaceLinks;
  students: StudentsData;
  archive: ArchiveItem[];
  notes: NoteItem[];
}

const LOCAL_STORE_KEY = 'ogretmen_workspace_v1';
const DEFAULT_GAMES_URL = 'https://byf1a.my.canva.site/';

let detectedMode: BackendMode | null = null;

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function getDefaultLocalStore(): LocalStore {
  return {
    auth: null,
    links: {
      trackingUrl: '',
      archiveUrl: '',
      gamesUrl: DEFAULT_GAMES_URL,
    },
    students: {
      columns: ['1.', '2.', '3.', '4.'],
      rows: [
        { id: createId(), name: 'Mehmet', scores: ['', '', '', ''] },
        { id: createId(), name: 'Ali', scores: ['', '', '', ''] },
        { id: createId(), name: 'Cem', scores: ['', '', '', ''] },
      ],
    },
    archive: [],
    notes: [],
  };
}

function readLocalStore(): LocalStore {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORE_KEY);
    if (!raw) {
      const initial = getDefaultLocalStore();
      writeLocalStore(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<LocalStore>;
    return {
      auth: parsed.auth ?? null,
      links: {
        trackingUrl: typeof parsed.links?.trackingUrl === 'string' ? parsed.links.trackingUrl : '',
        archiveUrl: typeof parsed.links?.archiveUrl === 'string' ? parsed.links.archiveUrl : '',
        gamesUrl:
          typeof parsed.links?.gamesUrl === 'string' ? parsed.links.gamesUrl : DEFAULT_GAMES_URL,
      },
      students: parsed.students ?? getDefaultLocalStore().students,
      archive: Array.isArray(parsed.archive) ? parsed.archive : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
    };
  } catch {
    return getDefaultLocalStore();
  }
}

function writeLocalStore(store: LocalStore): void {
  window.localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(store));
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashLocalPassword(password: string, saltHex?: string): Promise<{ salt: string; hash: string }> {
  const saltBytes = saltHex
    ? new Uint8Array(saltHex.match(/.{2}/g)?.map((h) => Number.parseInt(h, 16)) ?? [])
    : typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function'
      ? crypto.getRandomValues(new Uint8Array(16))
      : new Uint8Array(16).map(() => Math.floor(Math.random() * 256));
  const usedSaltHex = saltHex ?? bytesToHex(saltBytes);

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const derivedBits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBytes,
        iterations: 100_000,
        hash: 'SHA-256',
      },
      keyMaterial,
      256,
    );
    return {
      salt: usedSaltHex,
      hash: bytesToHex(new Uint8Array(derivedBits)),
    };
  }

  let acc = 0x811c9dc5;
  const combined = `${usedSaltHex}:${password}`;
  for (let i = 0; i < combined.length; i += 1) {
    acc ^= combined.charCodeAt(i);
    acc = Math.imul(acc, 0x01000193);
  }
  return {
    salt: usedSaltHex,
    hash: (acc >>> 0).toString(16).padStart(8, '0'),
  };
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

export async function getAuthStatus(): Promise<{ status: AuthStatus; mode: BackendMode }> {
  const isKnownStaticHost =
    typeof window !== 'undefined' &&
    (window.location.hostname.endsWith('.github.io') || window.location.protocol === 'file:');

  if (!isKnownStaticHost) {
    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 2500);
      const response = await fetch('/api/auth/status', { signal: controller.signal });
      window.clearTimeout(timeoutId);
      const contentType = response.headers.get('content-type') || '';
      if (response.ok && contentType.includes('application/json')) {
        const data = (await response.json()) as AuthStatus;
        if (typeof data.initialized === 'boolean') {
          detectedMode = 'server';
          return { status: data, mode: 'server' };
        }
      }
    } catch {
      // Static hosting (e.g., GitHub Pages) falls back to browser storage mode.
    }
  }

  detectedMode = 'local';
  const store = readLocalStore();
  return {
    status: {
      initialized: Boolean(store.auth),
      envConfigured: false,
    },
    mode: 'local',
  };
}

export async function authenticateTeacher(
  isSetupMode: boolean,
  username: string,
  password: string,
): Promise<{ token: string; username: string }> {
  if (detectedMode === 'server') {
    const endpoint = isSetupMode ? '/api/auth/setup' : '/api/auth/login';
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const payload = (await response.json()) as {
      token?: string;
      username?: string;
      error?: string;
    };
    if (!response.ok || !payload.token || !payload.username) {
      throw new Error(payload.error || 'Giriş işlemi tamamlanamadı.');
    }
    return { token: payload.token, username: payload.username };
  }

  const store = readLocalStore();
  if (isSetupMode) {
    if (store.auth) {
      throw new Error('Öğretmen hesabı zaten tanımlanmış.');
    }
    if (username.length < 2 || username.length > 64) {
      throw new Error('Kullanıcı adı 2 ile 64 karakter arasında olmalıdır.');
    }
    if (password.length < 4 || password.length > 128) {
      throw new Error('Şifre en az 4 karakter olmalıdır.');
    }
    const { salt, hash } = await hashLocalPassword(password);
    store.auth = { username, salt, passwordHash: hash };
    writeLocalStore(store);
    return { token: `local-${createId()}`, username };
  }

  if (!store.auth) {
    throw new Error('Önce ilk kurulum hesabını oluşturmalısınız.');
  }
  const { hash } = await hashLocalPassword(password, store.auth.salt);
  if (username !== store.auth.username || hash !== store.auth.passwordHash) {
    throw new Error('Kullanıcı adı veya şifre hatalı.');
  }
  return { token: `local-${createId()}`, username: store.auth.username };
}

async function serverRequest<T>(token: string, url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers ?? {}),
    },
  });
  if (response.status === 401) {
    const err = new Error('Oturum süresi doldu.') as Error & { status?: number };
    err.status = 401;
    throw err;
  }
  const payload = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(payload.error || 'İşlem başarısız oldu.');
  }
  return payload;
}

export async function loadWorkspace(token: string): Promise<WorkspaceData> {
  if (detectedMode === 'server') {
    return serverRequest<WorkspaceData>(token, '/api/workspace');
  }
  const store = readLocalStore();
  return {
    username: store.auth?.username || 'Öğretmen',
    links: store.links,
    students: store.students,
    archive: store.archive,
    notes: store.notes,
  };
}

export async function saveLinks(token: string, links: WorkspaceLinks): Promise<WorkspaceLinks> {
  if (detectedMode === 'server') {
    const data = await serverRequest<{ links: WorkspaceLinks }>(token, '/api/workspace/links', {
      method: 'PUT',
      body: JSON.stringify(links),
    });
    return data.links;
  }

  if (
    !isValidHttpUrl(links.trackingUrl) ||
    !isValidHttpUrl(links.archiveUrl) ||
    !isValidHttpUrl(links.gamesUrl)
  ) {
    throw new Error('Bağlantılar yalnızca http:// veya https:// ile başlamalıdır.');
  }
  const store = readLocalStore();
  store.links = links;
  writeLocalStore(store);
  return store.links;
}

export async function saveStudents(token: string, students: StudentsData): Promise<StudentsData> {
  if (detectedMode === 'server') {
    const data = await serverRequest<{ students: StudentsData }>(token, '/api/workspace/students', {
      method: 'PUT',
      body: JSON.stringify(students),
    });
    return data.students;
  }

  const store = readLocalStore();
  store.students = students;
  writeLocalStore(store);
  return store.students;
}

export async function addArchiveItem(
  token: string,
  payload: { title: string; category: string; imageDataUrl: string },
): Promise<ArchiveItem> {
  if (detectedMode === 'server') {
    const data = await serverRequest<{ item: ArchiveItem }>(token, '/api/workspace/archive', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.item;
  }

  const store = readLocalStore();
  const newItem: ArchiveItem = {
    id: createId(),
    title: payload.title.trim() || 'Yapay Zeka Görseli',
    category: payload.category || 'Yapay Zeka',
    createdAt: new Date().toISOString(),
    imageDataUrl: payload.imageDataUrl,
  };
  store.archive.unshift(newItem);
  writeLocalStore(store);
  return newItem;
}

export async function deleteArchiveItem(token: string, id: string): Promise<void> {
  if (detectedMode === 'server') {
    await serverRequest<{ deletedId: string }>(token, `/api/workspace/archive/${id}`, {
      method: 'DELETE',
    });
    return;
  }

  const store = readLocalStore();
  store.archive = store.archive.filter((item) => item.id !== id);
  writeLocalStore(store);
}

export async function addNote(
  token: string,
  payload: { title: string; content: string; date: string; category: string; pinned: boolean },
): Promise<NoteItem> {
  if (detectedMode === 'server') {
    const data = await serverRequest<{ note: NoteItem }>(token, '/api/workspace/notes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.note;
  }

  const store = readLocalStore();
  const newNote: NoteItem = {
    id: createId(),
    title: payload.title.trim() || 'Başlıksız Not',
    content: payload.content.trim(),
    date: payload.date,
    category: payload.category || 'Genel',
    pinned: payload.pinned,
    updatedAt: new Date().toISOString(),
  };
  store.notes.unshift(newNote);
  writeLocalStore(store);
  return newNote;
}

export async function updateNote(
  token: string,
  id: string,
  payload: Partial<Pick<NoteItem, 'title' | 'content' | 'date' | 'category' | 'pinned'>>,
): Promise<NoteItem> {
  if (detectedMode === 'server') {
    const data = await serverRequest<{ note: NoteItem }>(token, `/api/workspace/notes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return data.note;
  }

  const store = readLocalStore();
  const target = store.notes.find((n) => n.id === id);
  if (!target) {
    throw new Error('Not bulunamadı.');
  }
  if (typeof payload.title === 'string') target.title = payload.title.trim() || 'Başlıksız Not';
  if (typeof payload.content === 'string') target.content = payload.content.trim();
  if (typeof payload.date === 'string') target.date = payload.date;
  if (typeof payload.category === 'string') target.category = payload.category;
  if (typeof payload.pinned === 'boolean') target.pinned = payload.pinned;
  target.updatedAt = new Date().toISOString();
  writeLocalStore(store);
  return target;
}

export async function deleteNote(token: string, id: string): Promise<void> {
  if (detectedMode === 'server') {
    await serverRequest<{ deletedId: string }>(token, `/api/workspace/notes/${id}`, {
      method: 'DELETE',
    });
    return;
  }

  const store = readLocalStore();
  store.notes = store.notes.filter((n) => n.id !== id);
  writeLocalStore(store);
}
