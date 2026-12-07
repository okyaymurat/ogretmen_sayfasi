import React, { useState } from 'react';
import { BookOpen, Eye, EyeOff, Lock, User } from 'lucide-react';
import type { AuthStatus } from '../types/workspace';

interface LoginScreenProps {
  authStatus: AuthStatus;
  onAuthenticated: (token: string, username: string) => void;
}

export function LoginScreen({ authStatus, onAuthenticated }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isSetupMode = !authStatus.initialized;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setErrorMessage('Lütfen kullanıcı adı ve şifre alanlarını doldurun.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isSetupMode ? '/api/auth/setup' : '/api/auth/login';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: trimmedUser, password }),
      });

      const payload = (await response.json()) as {
        token?: string;
        username?: string;
        error?: string;
      };

      if (!response.ok || !payload.token || !payload.username) {
        setErrorMessage(payload.error || 'Giriş işlemi tamamlanamadı.');
        return;
      }

      onAuthenticated(payload.token, payload.username);
    } catch {
      setErrorMessage('Sunucuya bağlanılamadı. Lütfen tekrar deneyin.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between px-4 py-10">
      <div className="max-w-md w-full mx-auto my-auto">
        <div className="mb-8">
          <div className="inline-flex items-center gap-2.5 text-slate-900 mb-3">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-blue-800 text-white">
              <BookOpen className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
            <span className="text-lg font-bold tracking-tight">Öğretmen Çalışma Alanı</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {isSetupMode ? 'İlk Kurulum: Öğretmen Hesabı' : 'Öğretmen Girişi'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
            {isSetupMode
              ? 'Çalışma alanınızı korumak için kullanacağınız kullanıcı adı ve şifreyi belirleyin.'
              : 'Öğrenci takip listesi, görsel arşivi ve ders notlarınıza erişmek için giriş yapın.'}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {errorMessage}
            </div>
          )}

          <div>
            <label
              htmlFor="teacher-username"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Kullanıcı Adı
            </label>
            <div className="relative">
              <User
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="teacher-username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Kullanıcı adınız"
                className="w-full h-11 pl-10 pr-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800 transition-colors"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="teacher-password"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Şifre
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="teacher-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Şifreniz"
                className="w-full h-11 pl-10 pr-11 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 px-4 rounded-lg bg-blue-800 text-white text-sm font-semibold hover:bg-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800 focus-visible:ring-offset-2 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting
              ? 'İşleniyor...'
              : isSetupMode
                ? 'Hesabı Oluştur ve Giriş Yap'
                : 'Giriş Yap'}
          </button>
        </form>
      </div>

      <footer className="text-center text-xs text-slate-500 mt-8">
        Öğretmen Çalışma Alanı · Güvenli Oturum Erişimi
      </footer>
    </div>
  );
}
