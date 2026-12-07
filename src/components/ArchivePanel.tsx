import React, { useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { ArchiveItem } from '../types/workspace';

interface ArchivePanelProps {
  items: ArchiveItem[];
  archiveUrl: string;
  onSaveArchiveUrl: (nextUrl: string) => Promise<void>;
  onAddArchiveItem: (payload: {
    title: string;
    category: string;
    imageDataUrl: string;
  }) => Promise<void>;
  onDeleteArchiveItem: (id: string) => Promise<void>;
}

function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function ArchivePanel({
  items,
  archiveUrl,
  onSaveArchiveUrl,
  onAddArchiveItem,
  onDeleteArchiveItem,
}: ArchivePanelProps) {
  const [editingLink, setEditingLink] = useState(false);
  const [linkInput, setLinkInput] = useState(archiveUrl);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [imageTitle, setImageTitle] = useState('');
  const [imageCategory, setImageCategory] = useState('Yapay Zeka');
  const [saving, setSaving] = useState(false);
  const [previewItem, setPreviewItem] = useState<ArchiveItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const hasValidLink = isSafeExternalUrl(archiveUrl);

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
      await onSaveArchiveUrl(trimmed);
      setEditingLink(false);
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Arşiv bağlantısı kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }

  async function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    setUploadError(null);
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      setUploadError('Yalnızca PNG, JPEG, WEBP veya GIF dosyaları yüklenebilir.');
      return;
    }
    if (file.size > 3.8 * 1024 * 1024) {
      setUploadError('Görsel boyutu en fazla 3.8 MB olabilir.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const derivedTitle =
        imageTitle.trim() || file.name.replace(/\.[^.]+$/, '') || 'Yapay Zeka Görseli';
      setSaving(true);
      try {
        await onAddArchiveItem({
          title: derivedTitle,
          category: imageCategory,
          imageDataUrl: dataUrl,
        });
        setImageTitle('');
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : 'Görsel eklenemedi.');
      } finally {
        setSaving(false);
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <section
      id="arsivim"
      aria-labelledby="archive-heading"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h2 id="archive-heading" className="text-lg font-bold tracking-tight text-slate-900">
              Arşivim
            </h2>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              Yapay Zeka Paylaşımlarım · {items.length} kayıtlı görsel
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasValidLink ? (
              <a
                href={archiveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-800 text-white text-xs font-semibold hover:bg-blue-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800 focus-visible:ring-offset-2"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Arşivim Klasörünü Aç</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setLinkInput(archiveUrl);
                  setEditingLink(true);
                }}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-800 text-white text-xs font-semibold hover:bg-blue-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800 focus-visible:ring-offset-2"
              >
                <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Arşiv Linki Ekle</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setLinkInput(archiveUrl);
                setEditingLink((prev) => !prev);
                setLinkError(null);
              }}
              aria-label="Arşiv bağlantısını düzenle"
              title="Arşiv bağlantısını düzenle"
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Link2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {editingLink && (
          <form onSubmit={handleSaveLink} className="mt-4 pb-4 border-b border-slate-100 space-y-2">
            <label htmlFor="archive-url-input" className="block text-xs font-medium text-slate-700">
              Görsel Arşiv Klasör Bağlantısı (Google Drive / OneDrive / Bulut)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="archive-url-input"
                type="url"
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="https://drive.google.com/drive/folders/..."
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

        <div className="mt-4">
          {items.length === 0 ? (
            <div className="py-6 px-4 rounded-lg border border-dashed border-slate-200 bg-slate-50/50 text-center">
              <ImageIcon className="w-6 h-6 text-slate-400 mx-auto mb-2" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-700">
                Arşivinizde henüz kayıtlı görsel yok
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Oluşturduğunuz görselleri aşağıdan arşive ekleyebilir veya klasör linkinizi bağlayabilirsiniz.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-56 overflow-y-auto pr-1">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="group relative border border-slate-200 rounded-lg overflow-hidden bg-slate-50"
                >
                  <button
                    type="button"
                    onClick={() => setPreviewItem(item)}
                    className="block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800"
                  >
                    <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                      <img
                        src={item.imageDataUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      />
                    </div>
                    <div className="px-2.5 py-2 bg-white">
                      <p className="text-xs font-medium text-slate-900 truncate">{item.title}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {item.category} ·{' '}
                        {new Date(item.createdAt).toLocaleDateString('tr-TR')}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteArchiveItem(item.id)}
                    aria-label={`${item.title} görselini sil`}
                    className="absolute top-1.5 right-1.5 w-7 h-7 rounded-md bg-white/90 text-slate-600 hover:text-red-600 inline-flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-slate-100 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={imageTitle}
            onChange={(e) => setImageTitle(e.target.value)}
            placeholder="Görsel başlığı (isteğe bağlı)"
            aria-label="Görsel başlığı"
            className="flex-1 min-w-[140px] h-9 px-3 rounded-lg border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
          />
          <select
            value={imageCategory}
            onChange={(e) => setImageCategory(e.target.value)}
            aria-label="Görsel kategorisi"
            className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-800/20"
          >
            <option value="Yapay Zeka">Yapay Zeka</option>
            <option value="Ders Materyali">Ders Materyali</option>
            <option value="Etkinlik">Etkinlik</option>
          </select>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleFileSelect}
            className="hidden"
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Görsel Ekle</span>
          </button>
        </div>
        {uploadError && <p className="text-xs text-red-600">{uploadError}</p>}
      </div>

      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewItem.title}
          className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="bg-white rounded-xl max-w-2xl w-full overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{previewItem.title}</h3>
                <p className="text-xs text-slate-500">
                  {previewItem.category} ·{' '}
                  {new Date(previewItem.createdAt).toLocaleDateString('tr-TR')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label="Önizlemeyi kapat"
                className="w-8 h-8 rounded-md text-slate-500 hover:bg-slate-100 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-slate-100 max-h-[70vh] flex items-center justify-center overflow-hidden">
              <img
                src={previewItem.imageDataUrl}
                alt={previewItem.title}
                referrerPolicy="no-referrer"
                className="max-h-[70vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
