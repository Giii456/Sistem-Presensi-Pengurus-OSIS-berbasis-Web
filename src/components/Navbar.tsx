'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  Menu,
  X,
  Camera,
  Calendar,
  Home,
  ShieldCheck,
} from 'lucide-react';
import { fetchActiveKegiatanToday } from '@/lib/dataStore';
import ThemeToggle from '@/components/ThemeToggle';
import FullscreenToggle from '@/components/FullscreenToggle';

export default function Navbar() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [hasActiveKegiatan, setHasActiveKegiatan] = useState<boolean>(false);

  useEffect(() => {
    async function checkActiveSchedule() {
      try {
        const active = await fetchActiveKegiatanToday();
        setHasActiveKegiatan(!!active);
      } catch (err) {
        console.warn('Gagal memverifikasi jadwal aktif:', err);
        setHasActiveKegiatan(false);
      }
    }

    checkActiveSchedule();
  }, [pathname]);

  if (pathname.startsWith('/admin') || pathname === '/login-admin') {
    return null;
  }

  const navLinks: Array<{ href: string; label: string; icon: React.ElementType; exact: boolean }> = [
    { href: '/', label: 'Beranda', icon: Home, exact: true },
    { href: '/#kegiatan', label: 'Jadwal Kegiatan', icon: Calendar, exact: false },
  ];

  if (hasActiveKegiatan) {
    navLinks.push({
      href: '/#absen',
      label: 'Absen',
      icon: Camera,
      exact: false,
    });
  }

  const isLinkActive = (href: string, exact: boolean) => {
    if (exact) {
      return pathname === href;
    }
    return pathname === href || (pathname.startsWith(href) && href !== '/');
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 shadow-sm">
      <div className="container mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center space-x-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white font-bold shadow-md shadow-blue-500/20 group-hover:bg-blue-700 transition-colors">
            OS
          </div>
          <div>
            <span className="font-bold text-slate-900 dark:text-white text-base sm:text-lg block leading-tight">
              Presensi OSIS
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Biometric Face Recognition
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center space-x-1 sm:space-x-1.5 text-sm font-medium">
          {navLinks.map((item) => {
            const active = isLinkActive(item.href, item.exact);
            return (
              <Link
                key={item.label}
                href={item.href}
                className={`px-3 py-2 rounded-lg transition-colors flex items-center gap-1.5 ${
                  active
                    ? 'bg-slate-100 text-blue-600 font-semibold dark:bg-slate-800 dark:text-blue-400'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-blue-600 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {item.label === 'Absen' && (
                  <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse mr-0.5" />
                )}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center space-x-2">
          <ThemeToggle mode="segmented" />
          <FullscreenToggle
            variant="outline"
            size="icon"
            className="h-9 w-9 rounded-xl border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
          />

          <Link href="/admin/dashboard">
            <Button
              size="sm"
              variant="outline"
              className="border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300 dark:hover:bg-blue-950/60 gap-1.5 rounded-xl font-semibold shadow-sm"
            >
              <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Portal Admin</span>
            </Button>
          </Link>
        </div>

        <div className="md:hidden flex items-center gap-1.5">
          <ThemeToggle
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-lg"
          />
          <FullscreenToggle
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-lg text-slate-700 dark:text-slate-300"
          />

          <Link href="/admin/dashboard">
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs border-blue-200 text-blue-700 dark:border-blue-900 dark:text-blue-300 gap-1"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Admin</span>
            </Button>
          </Link>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="h-10 w-10"
          >
            {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {isMobileMenuOpen && (
        <div className="md:hidden border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 px-4 pt-2 pb-4 space-y-1">
          {navLinks.map((item) => {
            const active = isLinkActive(item.href, item.exact);
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm ${
                  active
                    ? 'bg-blue-50 text-blue-600 font-semibold dark:bg-slate-800 dark:text-blue-400'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <item.icon className="h-4 w-4 text-slate-400" />
                <span>{item.label}</span>
                {item.label === 'Absen' && (
                  <span className="ml-auto inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                    Live
                  </span>
                )}
              </Link>
            );
          })}

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 mt-2 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <ThemeToggle
                mode="segmented"
                className="w-full"
              />
              <FullscreenToggle
                variant="outline"
                showLabel
                className="w-full h-9 justify-center text-xs rounded-xl border-slate-200 dark:border-slate-700"
              />
            </div>

            <Link
              href="/admin/dashboard"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block"
            >
              <Button size="sm" variant="outline" className="w-full border-blue-200 text-blue-700 dark:border-blue-900 dark:text-blue-300 gap-2">
                <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Masuk ke Portal Admin
              </Button>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
