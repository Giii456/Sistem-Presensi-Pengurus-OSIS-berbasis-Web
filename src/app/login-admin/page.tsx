'use client';

import React, { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  ShieldCheck,
  Lock,
  Mail,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle';
import FullscreenToggle from '@/components/FullscreenToggle';

function LoginAdminForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams?.get('redirectTo') || '/admin/dashboard';

  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email.trim() || !password.trim()) {
      setErrorMessage('Harap isi alamat email dan password.');
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password: password.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMessage(data.message || 'Login gagal. Periksa kembali email dan password Anda.');
        setIsLoading(false);
        return;
      }

      setSuccessMessage('Autentikasi berhasil! Mengalihkan ke Dashboard Administrator...');

      const { saveAdminSessionToBrowser } = await import('@/lib/dataStore');
      saveAdminSessionToBrowser(data.user);

      setTimeout(() => {
        router.push(redirectTo);
        router.refresh();
      }, 700);
    } catch (err: unknown) {
      console.error('Login error:', err);
      setErrorMessage(
        err instanceof Error ? err.message : 'Terjadi kendala jaringan saat menghubungi server.'
      );
      setIsLoading(false);
    }
  };

  return (
    <Card className="border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg rounded-2xl">
      <CardHeader className="space-y-1 pb-4">
        <CardTitle className="text-lg font-bold text-slate-900 dark:text-white flex items-center justify-between gap-2">
          <span>Masuk Akun Admin</span>
          <Badge variant="outline" className="text-blue-700 border-blue-200 bg-blue-50 dark:text-blue-300 dark:border-blue-800 dark:bg-blue-950/60 font-mono text-[11px]">
            Role: Admin / Super Admin
          </Badge>
        </CardTitle>
        <CardDescription className="text-xs text-slate-500 dark:text-slate-400">
          Gunakan kredensial pengurus terverifikasi untuk melanjutkan.
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleLogin}>
        <CardContent className="space-y-4">
          {errorMessage && (
            <Alert variant="destructive" className="border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">
              <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
              <AlertTitle className="text-xs font-semibold">Gagal Autentikasi</AlertTitle>
              <AlertDescription className="text-xs text-red-700 dark:text-red-300">{errorMessage}</AlertDescription>
            </Alert>
          )}

          {successMessage && (
            <Alert className="border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <AlertTitle className="text-xs font-semibold">Sukses</AlertTitle>
              <AlertDescription className="text-xs text-emerald-700 dark:text-emerald-300">{successMessage}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              Email Administrator
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="admin@osis.sch.id"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={isLoading}
              className="bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600 text-xs h-10"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password" className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              Kata Sandi
            </Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={isLoading}
              className="bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600 text-xs h-10"
            />
          </div>
        </CardContent>

        <CardFooter className="flex flex-col gap-3 pt-2">
          <Button
            type="submit"
            disabled={isLoading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-md shadow-blue-500/20 gap-2 h-10 text-xs sm:text-sm"
          >
            {isLoading ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Memverifikasi Sesi...
              </>
            ) : (
              <>
                Masuk ke Dashboard Admin
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>

          <div className="flex items-center justify-between w-full text-xs text-slate-500 dark:text-slate-400 pt-1">
            <Link href="/" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors font-medium">
              &larr; Kembali ke Beranda
            </Link>
            <Link href="/dashboard/scanner" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors font-medium">
              Buka Scanner Presensi &rarr;
            </Link>
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}

export default function LoginAdminPage() {
  return (
    <div className="relative min-h-screen flex items-center justify-center p-4 sm:p-6 bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-50">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <ThemeToggle mode="segmented" />
        <FullscreenToggle
          variant="outline"
          size="icon"
          className="h-9 w-9 rounded-xl border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 text-slate-700 dark:text-slate-300"
        />
      </div>

      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-100/80 border border-blue-200 px-3.5 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950/60 dark:border-blue-800 dark:text-blue-300 shadow-sm mb-2">
            <ShieldCheck className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span>Portal Khusus Administrator OSIS</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Login Administrator
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Akses rute internal kelola pengurus, jadwal kegiatan rapat, dan rekap absensi.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="p-8 text-center text-slate-500">
              <RefreshCw className="h-6 w-6 animate-spin mx-auto text-blue-600 mb-2" />
              <p className="text-xs font-medium">Memuat halaman login...</p>
            </div>
          }
        >
          <LoginAdminForm />
        </Suspense>
      </div>
    </div>
  );
}
