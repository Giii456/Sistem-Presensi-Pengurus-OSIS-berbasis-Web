'use client';

import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { Button, ButtonProps } from '@/components/ui/button';
import { useTheme } from '@/components/ThemeProvider';
import { cn } from '@/lib/utils';

interface ThemeToggleProps {
  mode?: 'button' | 'segmented';
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  showLabel?: boolean;
  className?: string;
}

export default function ThemeToggle({
  mode = 'button',
  variant = 'outline',
  size = 'icon',
  showLabel = false,
  className,
}: ThemeToggleProps) {
  const { theme, setTheme, toggleTheme, mounted } = useTheme();
  const activeTheme = mounted ? theme : 'light';
  const isDark = activeTheme === 'dark';

  if (mode === 'segmented') {
    return (
      <div
        role="group"
        aria-label="Pengaturan Mode Tampilan"
        className={cn(
          'inline-flex h-9 items-center rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 text-xs font-semibold shadow-sm dark:border-slate-700 dark:bg-slate-800/90',
          className
        )}
      >
        <button
          type="button"
          onClick={() => setTheme('light')}
          aria-pressed={!isDark}
          title="Aktifkan Mode Cerah"
          className={cn(
            'inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1 transition-all',
            !isDark
              ? 'bg-white text-amber-600 shadow-sm dark:bg-slate-900 dark:text-amber-400'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
          )}
        >
          <Sun className="h-3.5 w-3.5 shrink-0" />
          <span>Cerah</span>
        </button>

        <button
          type="button"
          onClick={() => setTheme('dark')}
          aria-pressed={isDark}
          title="Aktifkan Mode Gelap"
          className={cn(
            'inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1 transition-all',
            isDark
              ? 'bg-slate-900 text-blue-400 shadow-sm ring-1 ring-slate-700'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
          )}
        >
          <Moon className="h-3.5 w-3.5 shrink-0" />
          <span>Gelap</span>
        </button>
      </div>
    );
  }

  const label = isDark ? 'Mode Cerah' : 'Mode Gelap';
  const title = isDark ? 'Ubah ke Mode Cerah' : 'Ubah ke Mode Gelap';

  return (
    <Button
      type="button"
      variant={variant}
      size={showLabel ? 'sm' : size}
      onClick={toggleTheme}
      title={title}
      aria-label={title}
      aria-pressed={isDark}
      className={cn(
        'transition-colors',
        showLabel ? 'gap-2 justify-start' : '',
        className
      )}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-amber-400 shrink-0" />
      ) : (
        <Moon className="h-4 w-4 text-slate-700 dark:text-slate-300 shrink-0" />
      )}
      {showLabel && <span>{label}</span>}
    </Button>
  );
}
