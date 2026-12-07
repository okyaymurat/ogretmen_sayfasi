import React, { useState } from 'react';
import { Check, ExternalLink, Gamepad2, Link2 } from 'lucide-react';

interface GamesPanelProps {
  gamesUrl: string;
  onSaveGamesUrl: (nextUrl: string) => Promise<void>;
}

function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function GamesPanel({ gamesUrl, onSaveGamesUrl }: GamesPanelProps) {
  const [editingLink, setEditingLink] = useState(false);
  const [linkInput, setLinkInput] = useState(gamesUrl);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const hasValidLink = isSafeExternalUrl(gamesUrl);

  async function handleSaveLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLinkError(null);
    const trimmed = linkInput.trim();
    if (trimmed && !isSafeExternalUrl(trimmed)) {
      setLinkError('Bağlantı http:// veya https:// ile başlamalıdır.');
      return;
    }
    setSaving(true);
    try {
      await onSaveGamesUrl(trimmed);
      setEditingLink(false);
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Oyun bağlantısı kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      id="oyunlarim"
      aria-labelledby="games-heading"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Gamepad2 className="w-4 h-4 text-blue-800 shrink-0" aria-hidden="true" />
            <h2 id="games-heading" className="text-lg font-bold tracking-tight text-slate-900">
              Oyunlarım
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 truncate">
            {hasValidLink ? gamesUrl : 'Henüz oyun bağlantısı tanımlanmadı'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasValidLink ? (
            <a
              href={gamesUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-800 text-white text-xs font-semibold hover:bg-blue-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800 focus-visible:ring-offset-2"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Oyunu Aç</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => {
                setLinkInput(gamesUrl);
                setEditingLink(true);
              }}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-800 text-white text-xs font-semibold hover:bg-blue-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800 focus-visible:ring-offset-2"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Oyun Linki Ekle</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setLinkInput(gamesUrl);
              setEditingLink((prev) => !prev);
              setLinkError(null);
            }}
            aria-label="Oyun bağlantısını düzenle"
            title="Oyun bağlantısını düzenle"
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Link2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {editingLink && (
        <form onSubmit={handleSaveLink} className="mt-4 pt-4 border-t border-slate-100 space-y-2">
          <label htmlFor="games-url-input" className="block text-xs font-medium text-slate-700">
            Oyun Bağlantısı
          </label>
          <div className="flex items-center gap-2">
            <input
              id="games-url-input"
              type="url"
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              placeholder="https://byf1a.my.canva.site/"
              className="flex-1 h-10 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
            />
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kaydet</span>
            </button>
          </div>
          {linkError && <p className="text-xs text-red-600">{linkError}</p>}
        </form>
      )}
    </section>
  );
}
