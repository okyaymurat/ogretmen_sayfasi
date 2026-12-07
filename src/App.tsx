import { useCallback, useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { ArchivePanel } from './components/ArchivePanel';
import { ClockCalendarPanel } from './components/ClockCalendarPanel';
import { GamesPanel } from './components/GamesPanel';
import { LoginScreen } from './components/LoginScreen';
import { NotesPanel } from './components/NotesPanel';
import { StudentTrackingPanel } from './components/StudentTrackingPanel';
import {
  addArchiveItem,
  addNote,
  deleteArchiveItem,
  deleteNote,
  getAuthStatus,
  loadWorkspace,
  saveLinks,
  saveStudents,
  updateNote,
} from './lib/workspaceClient';
import type { AuthStatus, NoteItem, StudentsData, WorkspaceData } from './types/workspace';

type ActiveSection = 'overview' | 'tracking' | 'games' | 'archive' | 'notes';

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayIso());
  const [activeNav, setActiveNav] = useState<ActiveSection>('overview');

  const fetchAuthStatus = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const { status } = await getAuthStatus();
      setAuthStatus(status);
    } catch {
      setErrorMessage('Başlatma durumu alınamadı. Lütfen sayfayı yenileyin.');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchWorkspace = useCallback(async (token: string) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await loadWorkspace(token);
      setWorkspace(data);
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 401) {
        setAuthToken(null);
        setWorkspace(null);
        return;
      }
      setErrorMessage(err instanceof Error ? err.message : 'Veriler yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAuthStatus();
  }, [fetchAuthStatus]);

  useEffect(() => {
    if (authToken) {
      void fetchWorkspace(authToken);
    }
  }, [authToken, fetchWorkspace]);

  function handleAuthenticated(token: string, username: string) {
    setAuthStatus((prev) =>
      prev ? { ...prev, initialized: true } : { initialized: true, envConfigured: false },
    );
    setAuthToken(token);
    setWorkspace((prev) => (prev ? { ...prev, username } : null));
  }

  function handleLogout() {
    setAuthToken(null);
    setWorkspace(null);
    void fetchAuthStatus();
  }

  async function handleUnauthorizedOrRun<T>(fn: (token: string) => Promise<T>): Promise<T> {
    if (!authToken) {
      throw new Error('Oturum bulunamadı.');
    }
    try {
      return await fn(authToken);
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 401) {
        setAuthToken(null);
        setWorkspace(null);
      }
      throw err;
    }
  }

  async function handleSaveStudents(nextStudents: StudentsData) {
    const updated = await handleUnauthorizedOrRun((token) => saveStudents(token, nextStudents));
    setWorkspace((prev) => (prev ? { ...prev, students: updated } : prev));
  }

  async function handleSaveTrackingUrl(nextUrl: string) {
    if (!workspace) return;
    const links = await handleUnauthorizedOrRun((token) =>
      saveLinks(token, {
        trackingUrl: nextUrl,
        archiveUrl: workspace.links.archiveUrl,
        gamesUrl: workspace.links.gamesUrl,
      }),
    );
    setWorkspace((prev) => (prev ? { ...prev, links } : prev));
  }

  async function handleSaveArchiveUrl(nextUrl: string) {
    if (!workspace) return;
    const links = await handleUnauthorizedOrRun((token) =>
      saveLinks(token, {
        trackingUrl: workspace.links.trackingUrl,
        archiveUrl: nextUrl,
        gamesUrl: workspace.links.gamesUrl,
      }),
    );
    setWorkspace((prev) => (prev ? { ...prev, links } : prev));
  }

  async function handleSaveGamesUrl(nextUrl: string) {
    if (!workspace) return;
    const links = await handleUnauthorizedOrRun((token) =>
      saveLinks(token, {
        trackingUrl: workspace.links.trackingUrl,
        archiveUrl: workspace.links.archiveUrl,
        gamesUrl: nextUrl,
      }),
    );
    setWorkspace((prev) => (prev ? { ...prev, links } : prev));
  }

  async function handleAddArchiveItem(payload: {
    title: string;
    category: string;
    imageDataUrl: string;
  }) {
    const item = await handleUnauthorizedOrRun((token) => addArchiveItem(token, payload));
    setWorkspace((prev) => (prev ? { ...prev, archive: [item, ...prev.archive] } : prev));
  }

  async function handleDeleteArchiveItem(id: string) {
    await handleUnauthorizedOrRun((token) => deleteArchiveItem(token, id));
    setWorkspace((prev) =>
      prev ? { ...prev, archive: prev.archive.filter((item) => item.id !== id) } : prev,
    );
  }

  async function handleAddNote(payload: {
    title: string;
    content: string;
    date: string;
    category: string;
    pinned: boolean;
  }) {
    const note = await handleUnauthorizedOrRun((token) => addNote(token, payload));
    setWorkspace((prev) => (prev ? { ...prev, notes: [note, ...prev.notes] } : prev));
  }

  async function handleUpdateNote(
    id: string,
    payload: Partial<Pick<NoteItem, 'title' | 'content' | 'date' | 'category' | 'pinned'>>,
  ) {
    const note = await handleUnauthorizedOrRun((token) => updateNote(token, id, payload));
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            notes: prev.notes.map((n) => (n.id === id ? note : n)),
          }
        : prev,
    );
  }

  async function handleDeleteNote(id: string) {
    await handleUnauthorizedOrRun((token) => deleteNote(token, id));
    setWorkspace((prev) =>
      prev ? { ...prev, notes: prev.notes.filter((n) => n.id !== id) } : prev,
    );
  }

  function handleNavClick(section: ActiveSection, elementId?: string) {
    setActiveNav(section);
    if (elementId) {
      const target = document.getElementById(elementId);
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  if (loading && !authStatus) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="h-5 w-44 bg-slate-200 rounded animate-pulse" />
          <div className="h-10 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-10 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-10 w-full bg-slate-200 rounded animate-pulse" />
        </div>
      </div>
    );
  }

  if (errorMessage && !authToken) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center space-y-4">
          <p className="text-sm font-medium text-red-700">{errorMessage}</p>
          <button
            type="button"
            onClick={() => void fetchAuthStatus()}
            className="h-10 px-4 rounded-lg bg-blue-800 text-white text-xs font-semibold hover:bg-blue-900 cursor-pointer"
          >
            Yeniden Dene
          </button>
        </div>
      </div>
    );
  }

  if (!authToken && authStatus) {
    return <LoginScreen authStatus={authStatus} onAuthenticated={handleAuthenticated} />;
  }

  if (!workspace) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="max-w-[1440px] mx-auto space-y-6">
          <div className="h-16 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="lg:col-span-7 h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('overview');
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Öğretmen Paneli
          </a>

          <nav
            aria-label="Ana gezinme"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => handleNavClick('overview')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeNav === 'overview'
                  ? 'border-blue-800 text-slate-900'
                  : 'border-transparent hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              Genel Bakış
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('tracking', 'ogrenci-takip')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeNav === 'tracking'
                  ? 'border-blue-800 text-slate-900'
                  : 'border-transparent hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              Öğrenci Takip
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('games', 'oyunlarim')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeNav === 'games'
                  ? 'border-blue-800 text-slate-900'
                  : 'border-transparent hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              Oyunlarım
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('archive', 'arsivim')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeNav === 'archive'
                  ? 'border-blue-800 text-slate-900'
                  : 'border-transparent hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              Arşivim
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('notes', 'notlar')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeNav === 'notes'
                  ? 'border-blue-800 text-slate-900'
                  : 'border-transparent hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              Notlar
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Çıkış Yap</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Hoş geldiniz, {workspace.username}
            </h1>
            <p className="mt-1 text-sm text-slate-600 tabular-nums">
              {workspace.students.rows.length} öğrenci · {workspace.archive.length} arşiv görseli ·{' '}
              {workspace.notes.length} not
            </p>
          </div>
          {errorMessage && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {errorMessage}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-6">
            <StudentTrackingPanel
              students={workspace.students}
              trackingUrl={workspace.links.trackingUrl}
              onSaveStudents={handleSaveStudents}
              onSaveTrackingUrl={handleSaveTrackingUrl}
            />
            <GamesPanel
              gamesUrl={workspace.links.gamesUrl}
              onSaveGamesUrl={handleSaveGamesUrl}
            />
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
              <ClockCalendarPanel
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                notes={workspace.notes}
              />
              <ArchivePanel
                items={workspace.archive}
                archiveUrl={workspace.links.archiveUrl}
                onSaveArchiveUrl={handleSaveArchiveUrl}
                onAddArchiveItem={handleAddArchiveItem}
                onDeleteArchiveItem={handleDeleteArchiveItem}
              />
            </div>

            <NotesPanel
              notes={workspace.notes}
              selectedDate={selectedDate}
              onAddNote={handleAddNote}
              onUpdateNote={handleUpdateNote}
              onDeleteNote={handleDeleteNote}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
