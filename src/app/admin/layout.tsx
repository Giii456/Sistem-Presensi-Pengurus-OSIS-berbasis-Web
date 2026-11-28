'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { getAdminSession, logoutAdmin } from '@/lib/dataStore';
import { supabase } from '@/lib/supabase';
import { AdminUser } from '@/types/database';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  LayoutDashboard,
  Calendar,
  Users,
  ClipboardCheck,
  ClipboardList,
  Camera,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  ChevronRight,
  ExternalLink,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';
import FullscreenToggle from '@/components/FullscreenToggle';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);

  useEffect(() => {
    async function verifyAuth() {
      try {
        const res = await fetch('/api/admin/me');
        if (res.ok) {
          const data = await res.json();
          if (data.authenticated && data.user) {
            setAdminUser(data.user);
            setIsCheckingAuth(false);
            return;
          }
        }
      } catch {
      }

      const localSession = getAdminSession();
      if (localSession && (localSession.role === 'admin' || localSession.role === 'super_admin')) {
        setAdminUser(localSession);
        setIsCheckingAuth(false);
        return;
      }

      router.replace(`/login-admin?redirectTo=${encodeURIComponent(pathname)}`);
    }

    verifyAuth();
  }, [pathname, router]);

  const handleLogout = async () => {
    try {
      logoutAdmin();
      await supabase.auth.signOut();
      await fetch('/api/admin/logout', { method: 'POST' });
    } catch (err) {
      console.warn('Logout warning:', err);
    } finally {
      window.location.href = '/';
    }
  };

  const navItems = [
    {
      label: 'Dashboard Utama',
      href: '/admin/dashboard',
      icon: LayoutDashboard,
      description: 'Ringkasan statistik & metrik',
    },
    {
      label: 'Kelola Kegiatan OSIS',
      href: '/admin/kegiatan',
      icon: Calendar,
      description: 'Jadwal & agenda rapat',
    },
    {
      label: 'Kelola Pengurus & Wajah',
      href: '/admin/pengurus',
      icon: Users,
      description: 'Data anggota & biometrik',
    },
    {
      label: 'Presensi Manual',
      href: '/admin/presensi-manual',
      icon: ClipboardCheck,
      description: 'Input hadir, sakit, & alpa',
    },
    {
      label: 'Rekap & Laporan Absensi',
      href: '/admin/rekap',
      icon: ClipboardList,
      description: 'Log per kegiatan & ekspor',
    },
  ];

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-white p-4">
        <RefreshCw className="h-8 w-8 animate-spin text-blue-500 mb-3" />
        <p className="text-sm font-semibold tracking-wide">Memverifikasi Hak Akses Administrator...</p>
        <span className="text-xs text-slate-500 mt-1">Harap tunggu sejenak</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col md:flex-row">
      <aside className="hidden md:flex flex-col w-72 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800">
          <Link href="/admin/dashboard" className="flex items-center space-x-3 group">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white font-bold shadow-md shadow-blue-500/20 group-hover:bg-blue-700 transition-colors">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <span className="font-bold text-slate-900 dark:text-white text-base block leading-tight">
                Admin OSIS
              </span>
              <span className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                Panel Kontrol Biometrik
              </span>
            </div>
          </Link>
        </div>

        <div className="p-4 mx-4 my-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/50">
          <div className="flex items-center justify-between">
            <div className="truncate">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {adminUser?.nama || 'Admin OSIS IP3A'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {adminUser?.email || 'osisip3a@gmail.com'}
              </p>
            </div>
            <Badge className="bg-blue-600 text-white text-[10px] shrink-0">
              {adminUser?.role === 'super_admin' ? 'Super Admin' : 'Admin'}
            </Badge>
          </div>
        </div>

        <nav className="flex-1 px-4 space-y-1.5 overflow-y-auto">
          <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 px-3 uppercase tracking-wider mb-2">
            Menu Administrasi
          </p>

          {navItems.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/80 hover:text-blue-600'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <Icon className={`h-4 w-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </div>
                {isActive && <ChevronRight className="h-4 w-4 opacity-75" />}
              </Link>
            );
          })}

          <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800">
            <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 px-3 uppercase tracking-wider mb-2">
              Sesi Presensi Scanner
            </p>

            <Link
              href="/dashboard/scanner"
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70 border border-emerald-200/50 dark:border-emerald-800/50 transition-all"
            >
              <div className="flex items-center space-x-3">
                <Camera className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Buka Kamera Scanner</span>
              </div>
              <ExternalLink className="h-3.5 w-3.5 opacity-70" />
            </Link>
          </div>
        </nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            className="w-full justify-start text-xs text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 font-semibold gap-2"
          >
            <LogOut className="h-4 w-4" />
            Keluar dari Sesi Admin
          </Button>
        </div>
      </aside>

      <header className="md:hidden sticky top-0 z-40 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-4 py-3">
        <Link href="/admin/dashboard" className="flex items-center space-x-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white font-bold">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <span className="font-bold text-slate-900 dark:text-white text-sm">
            Admin OSIS
          </span>
        </Link>

        <div className="flex items-center gap-1.5">
          <ThemeToggle
            variant="ghost"
            size="icon"
            className="h-9 w-9"
          />
          <FullscreenToggle
            variant="ghost"
            size="icon"
            className="h-9 w-9 text-slate-700 dark:text-slate-300"
          />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="h-9 w-9"
          >
            {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </header>

      {isMobileMenuOpen && (
        <div className="md:hidden fixed inset-x-0 top-14 z-50 border-b border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 flex items-center justify-between">
            <div className="truncate">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {adminUser?.nama || 'Administrator'}
              </p>
              <p className="text-[11px] text-slate-500">{adminUser?.email}</p>
            </div>
            <Badge className="bg-blue-600 text-white text-[10px]">
              {adminUser?.role === 'super_admin' ? 'Super Admin' : 'Admin'}
            </Badge>
          </div>

          <div className="space-y-1">
            {navItems.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              <ThemeToggle mode="segmented" className="w-full" />
              <FullscreenToggle
                variant="outline"
                showLabel
                className="w-full h-9 justify-center text-xs rounded-xl border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              />
            </div>

            <Link href="/dashboard/scanner" onClick={() => setIsMobileMenuOpen(false)}>
              <Button size="sm" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white gap-2">
                <Camera className="h-4 w-4" />
                Buka Kamera Scanner
              </Button>
            </Link>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="w-full text-red-600 hover:bg-red-50 text-xs gap-1.5"
            >
              <LogOut className="h-4 w-4" />
              Keluar dari Sesi
            </Button>
          </div>
        </div>
      )}

      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <div className="hidden md:flex h-16 border-b border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 backdrop-blur px-8 items-center justify-between">
          <div className="flex items-center space-x-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Admin</span>
            <span>/</span>
            <span className="font-semibold text-slate-900 dark:text-white capitalize">
              {pathname.split('/')[2]?.replace('-', ' ') || 'Dashboard'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle
              mode="segmented"
              className="h-8 text-xs rounded-lg"
            />
            <FullscreenToggle
              variant="outline"
              showLabel
              className="h-8 text-xs rounded-lg border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            />
          </div>
        </div>

        <div className="flex-1 p-4 sm:p-6 md:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
