import React, { useMemo, useState } from 'react';
import { Check, Pencil, Pin, Plus, Search, Trash2, X } from 'lucide-react';
import type { NoteItem } from '../types/workspace';

interface NotesPanelProps {
  notes: NoteItem[];
  selectedDate: string;
  onAddNote: (payload: {
    title: string;
    content: string;
    date: string;
    category: string;
    pinned: boolean;
  }) => Promise<void>;
  onUpdateNote: (
    id: string,
    payload: Partial<Pick<NoteItem, 'title' | 'content' | 'date' | 'category' | 'pinned'>>,
  ) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
}

type FilterMode = 'all' | 'selectedDate' | 'pinned';

export function NotesPanel({
  notes,
  selectedDate,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}: NotesPanelProps) {
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Genel');
  const [pinned, setPinned] = useState(false);
  const [noteDate, setNoteDate] = useState(selectedDate);
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  React.useEffect(() => {
    setNoteDate(selectedDate);
  }, [selectedDate]);

  const filteredNotes = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase('tr-TR');
    return notes
      .filter((note) => {
        if (filterMode === 'selectedDate' && note.date !== selectedDate) return false;
        if (filterMode === 'pinned' && !note.pinned) return false;
        if (query) {
          const hay = `${note.title} ${note.content} ${note.category}`.toLocaleLowerCase('tr-TR');
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [notes, filterMode, selectedDate, searchQuery]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() && !content.trim()) return;
    setSubmitting(true);
    try {
      await onAddNote({
        title: title.trim() || 'Başlıksız Not',
        content: content.trim(),
        date: noteDate || selectedDate,
        category,
        pinned,
      });
      setTitle('');
      setContent('');
      setPinned(false);
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(note: NoteItem) {
    setEditingId(note.id);
    setEditTitle(note.title);
    setEditContent(note.content);
  }

  async function saveEdit(id: string) {
    await onUpdateNote(id, {
      title: editTitle.trim() || 'Başlıksız Not',
      content: editContent.trim(),
    });
    setEditingId(null);
  }

  function formatDisplayDate(iso: string): string {
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return iso;
    return new Date(y, m - 1, d).toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  return (
    <section
      id="notlar"
      aria-labelledby="notes-heading"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 id="notes-heading" className="text-lg font-bold tracking-tight text-slate-900">
            Notlarım
          </h2>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {notes.length} kayıtlı not · Seçili gün: {formatDisplayDate(selectedDate)}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filterMode === 'all'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tümü
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('selectedDate')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filterMode === 'selectedDate'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Seçili Gün
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('pinned')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filterMode === 'pinned'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Önemli
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="py-4 border-b border-slate-200 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Not başlığı (ör. 8-A sınıfı ödev kontrolü)"
            aria-label="Not başlığı"
            className="sm:col-span-6 h-10 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Not kategorisi"
            className="sm:col-span-3 h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-800/20"
          >
            <option value="Genel">Genel</option>
            <option value="Ders">Ders</option>
            <option value="Öğrenci">Öğrenci</option>
            <option value="Hatırlatma">Hatırlatma</option>
          </select>
          <input
            type="date"
            value={noteDate}
            onChange={(e) => setNoteDate(e.target.value)}
            aria-label="Not tarihi"
            className="sm:col-span-3 h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-800/20"
          />
        </div>

        <textarea
          rows={2}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Not veya hatırlatma detayını buraya yazın..."
          aria-label="Not içeriği"
          className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800 resize-y"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setPinned((p) => !p)}
            aria-pressed={pinned}
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              pinned
                ? 'border-amber-300 bg-amber-50 text-amber-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Pin className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{pinned ? 'Önemli olarak işaretlendi' : 'Önemli olarak işaretle'}</span>
          </button>

          <button
            type="submit"
            disabled={submitting || (!title.trim() && !content.trim())}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-blue-800 text-white text-xs font-semibold hover:bg-blue-900 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Not Ekle</span>
          </button>
        </div>
      </form>

      <div className="pt-4 space-y-3">
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Notlarda ara..."
            aria-label="Notlarda ara"
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
          />
        </div>

        {filteredNotes.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              {notes.length === 0
                ? 'Henüz eklenmiş bir not yok.'
                : 'Seçili filtreye uygun not bulunamadı.'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Yukarıdaki formdan yeni bir ders notu veya günlük hatırlatma ekleyebilirsiniz.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filteredNotes.map((note) => {
              const isEditing = editingId === note.id;
              return (
                <li key={note.id} className="py-3.5 first:pt-1 last:pb-1">
                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 text-sm font-medium text-slate-900 focus:outline-none focus:border-blue-800"
                      />
                      <textarea
                        rows={2}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 focus:outline-none focus:border-blue-800"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex items-center gap-1 h-8 px-3 rounded-md border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>İptal</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void saveEdit(note.id)}
                          className="inline-flex items-center gap-1 h-8 px-3 rounded-md bg-blue-800 text-white text-xs font-semibold hover:bg-blue-900 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Kaydet</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <h3 className="text-sm font-semibold text-slate-900">{note.title}</h3>
                          <span className="text-xs text-slate-500">
                            {note.category} · {formatDisplayDate(note.date)}
                            {note.pinned ? ' · Önemli' : ''}
                          </span>
                        </div>
                        {note.content && (
                          <p className="mt-1 text-sm text-slate-600 whitespace-pre-wrap leading-relaxed">
                            {note.content}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void onUpdateNote(note.id, { pinned: !note.pinned })}
                          aria-label={note.pinned ? 'Önemli işaretini kaldır' : 'Önemli olarak işaretle'}
                          className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                            note.pinned
                              ? 'text-amber-600 hover:bg-amber-50'
                              : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(note)}
                          aria-label="Notu düzenle"
                          className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteNote(note.id)}
                          aria-label="Notu sil"
                          className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
