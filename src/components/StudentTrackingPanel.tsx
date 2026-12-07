import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  ExternalLink,
  Link2,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { StudentRow, StudentsData } from '../types/workspace';

interface StudentTrackingPanelProps {
  students: StudentsData;
  trackingUrl: string;
  onSaveStudents: (next: StudentsData) => Promise<void>;
  onSaveTrackingUrl: (nextUrl: string) => Promise<void>;
}

function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function StudentTrackingPanel({
  students,
  trackingUrl,
  onSaveStudents,
  onSaveTrackingUrl,
}: StudentTrackingPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [newStudentName, setNewStudentName] = useState('');
  const [editingLink, setEditingLink] = useState(false);
  const [linkInput, setLinkInput] = useState(trackingUrl);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const hasValidLink = isSafeExternalUrl(trackingUrl);

  const filteredRows = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase('tr-TR');
    if (!query) return students.rows;
    return students.rows.filter((row) =>
      row.name.toLocaleLowerCase('tr-TR').includes(query),
    );
  }, [students.rows, searchQuery]);

  function flashStatus(message: string) {
    setStatusFeedback(message);
    window.setTimeout(() => {
      setStatusFeedback((prev) => (prev === message ? null : prev));
    }, 2400);
  }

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
      await onSaveTrackingUrl(trimmed);
      setEditingLink(false);
      flashStatus('Takip bağlantısı kaydedildi.');
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Bağlantı kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }

  async function handleScoreChange(rowId: string, colIndex: number, value: string) {
    const nextRows = students.rows.map((row) => {
      if (row.id !== rowId) return row;
      const nextScores = [...row.scores];
      nextScores[colIndex] = value;
      return { ...row, scores: nextScores };
    });
    await onSaveStudents({ ...students, rows: nextRows });
  }

  async function handleAddStudent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = newStudentName.trim();
    if (!trimmed) return;
    const newRow: StudentRow = {
      id: crypto.randomUUID(),
      name: trimmed,
      scores: students.columns.map(() => ''),
    };
    setNewStudentName('');
    await onSaveStudents({
      ...students,
      rows: [...students.rows, newRow],
    });
    flashStatus(`${trimmed} listeye eklendi.`);
  }

  async function handleDeleteStudent(rowId: string) {
    const nextRows = students.rows.filter((r) => r.id !== rowId);
    await onSaveStudents({ ...students, rows: nextRows });
  }

  async function handleAddColumn() {
    if (students.columns.length >= 12) return;
    const nextLabel = `${students.columns.length + 1}.`;
    const nextColumns = [...students.columns, nextLabel];
    const nextRows = students.rows.map((row) => ({
      ...row,
      scores: [...row.scores, ''],
    }));
    await onSaveStudents({ columns: nextColumns, rows: nextRows });
  }

  function handleExportCsv() {
    const escapeCell = (val: string) => {
      if (/[",\n]/.test(val)) {
        return `"${val.replace(/"/g, '""')}"`;
      }
      return val;
    };
    const header = ['ad soyad', ...students.columns].map(escapeCell).join(',');
    const lines = students.rows.map((row) =>
      [row.name, ...students.columns.map((_, idx) => row.scores[idx] ?? '')]
        .map(escapeCell)
        .join(','),
    );
    const csvContent = `\uFEFF${[header, ...lines].join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'ogrenci_takip.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function handleCsvUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const text = (await file.text()).replace(/^\uFEFF/, '');
    const rawLines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (rawLines.length < 2) return;

    const headerParts = rawLines[0].split(',').map((h) => h.trim());
    const columns = headerParts.slice(1).filter(Boolean);
    if (columns.length === 0) return;

    const rows: StudentRow[] = [];
    for (let i = 1; i < rawLines.length; i += 1) {
      const cells = rawLines[i].split(',').map((c) => c.trim());
      const name = cells[0];
      if (!name) continue;
      rows.push({
        id: crypto.randomUUID(),
        name,
        scores: columns.map((_, idx) => cells[idx + 1] ?? ''),
      });
    }

    if (rows.length > 0) {
      await onSaveStudents({ columns, rows });
      flashStatus('CSV dosyası içe aktarıldı.');
    }
  }

  return (
    <section
      id="ogrenci-takip"
      aria-labelledby="student-tracking-heading"
      className="bg-white border border-slate-200 rounded-xl flex flex-col h-full"
    >
      <div className="p-5 sm:p-6 border-b border-slate-200">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2
              id="student-tracking-heading"
              className="text-lg font-bold tracking-tight text-slate-900"
            >
              Öğrenci Takip
            </h2>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {students.rows.length} öğrenci · {students.columns.length} takip sütunu
              {statusFeedback ? ` · ${statusFeedback}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasValidLink ? (
              <a
                href={trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-800 text-white text-xs font-semibold hover:bg-blue-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800 focus-visible:ring-offset-2"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Takip Bağlantısını Aç</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setLinkInput(trackingUrl);
                  setEditingLink(true);
                }}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-800 text-white text-xs font-semibold hover:bg-blue-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800 focus-visible:ring-offset-2"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Takip Linki Ekle ve Aç</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setLinkInput(trackingUrl);
                setEditingLink((prev) => !prev);
                setLinkError(null);
              }}
              aria-label="Takip bağlantısını düzenle"
              title="Bağlantıyı düzenle"
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Link2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {editingLink && (
          <form onSubmit={handleSaveLink} className="mt-4 pt-4 border-t border-slate-100 space-y-2.5">
            <label htmlFor="tracking-url-input" className="block text-xs font-medium text-slate-700">
              Harici Öğrenci Takip Dosyası Bağlantısı (Google E-Tablolar / Drive)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="tracking-url-input"
                type="url"
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/..."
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

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[180px]">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Öğrenci ara..."
              aria-label="Öğrenci ara"
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>CSV Yükle</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>CSV İndir</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-x-auto">
        {filteredRows.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              {students.rows.length === 0
                ? 'Henüz takip listesinde öğrenci bulunmuyor.'
                : 'Aramanızla eşleşen öğrenci bulunamadı.'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Aşağıdaki alandan yeni öğrenci ekleyebilir veya CSV yükleyebilirsiniz.
            </p>
          </div>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70">
                <th className="py-2.5 pl-5 pr-3 text-xs font-semibold text-slate-600 whitespace-nowrap">
                  Ad Soyad
                </th>
                {students.columns.map((col, idx) => (
                  <th
                    key={`${col}-${idx}`}
                    className="py-2.5 px-2 text-xs font-semibold text-slate-600 text-center tabular-nums whitespace-nowrap"
                  >
                    {col}
                  </th>
                ))}
                <th className="py-2.5 pl-2 pr-4 text-right text-xs font-semibold text-slate-500 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={handleAddColumn}
                    title="Yeni değerlendirme sütunu ekle"
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-800 hover:text-blue-900 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Sütun</span>
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70 transition-colors h-11">
                  <td className="py-1.5 pl-5 pr-3 text-sm font-medium text-slate-900 whitespace-nowrap">
                    {row.name}
                  </td>
                  {students.columns.map((_, colIdx) => (
                    <td key={colIdx} className="py-1.5 px-1.5 text-center">
                      <input
                        type="text"
                        aria-label={`${row.name} - ${students.columns[colIdx]}`}
                        defaultValue={row.scores[colIdx] ?? ''}
                        onBlur={(e) => {
                          const nextVal = e.target.value.trim();
                          if (nextVal !== (row.scores[colIdx] ?? '')) {
                            void handleScoreChange(row.id, colIdx, nextVal);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            (e.currentTarget as HTMLInputElement).blur();
                          }
                        }}
                        placeholder="—"
                        className="w-14 h-8 text-center text-sm font-mono tabular-nums text-slate-800 bg-transparent border border-transparent rounded hover:border-slate-200 focus:bg-white focus:border-blue-800 focus:outline-none transition-colors"
                      />
                    </td>
                  ))}
                  <td className="py-1.5 pl-2 pr-4 text-right">
                    <button
                      type="button"
                      onClick={() => void handleDeleteStudent(row.id)}
                      aria-label={`${row.name} öğrencisini sil`}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <form
        onSubmit={handleAddStudent}
        className="p-4 sm:px-5 border-t border-slate-200 bg-slate-50/50 rounded-b-xl flex items-center gap-2"
      >
        <input
          type="text"
          value={newStudentName}
          onChange={(e) => setNewStudentName(e.target.value)}
          placeholder="Yeni öğrenci adı ekle..."
          aria-label="Yeni öğrenci adı"
          className="flex-1 h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Öğrenci Ekle</span>
        </button>
      </form>
    </section>
  );
}
