'use client';

import React, { useState, useEffect, useCallback, RefObject } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { Button, ButtonProps } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  mozFullScreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  mozCancelFullScreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
  mozFullScreenEnabled?: boolean;
  msFullscreenEnabled?: boolean;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
  mozRequestFullScreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
};

const FALLBACK_EVENT = 'osis-fullscreen-fallback-change';
const CSS_FULLSCREEN_ATTR = 'data-css-fullscreen';

function getNativeFullscreenElement(doc: FullscreenDocument): Element | null {
  return (
    doc.fullscreenElement ||
    doc.webkitFullscreenElement ||
    doc.mozFullScreenElement ||
    doc.msFullscreenElement ||
    null
  );
}

function isNativeFullscreenAllowed(doc: FullscreenDocument, el: FullscreenElement): boolean {
  const hasRequestMethod = Boolean(
    el.requestFullscreen ||
      el.webkitRequestFullscreen ||
      el.mozRequestFullScreen ||
      el.msRequestFullscreen
  );
  if (!hasRequestMethod) return false;

  if (typeof doc.fullscreenEnabled === 'boolean' && !doc.fullscreenEnabled) return false;
  if (typeof doc.webkitFullscreenEnabled === 'boolean' && !doc.webkitFullscreenEnabled) return false;
  if (typeof doc.mozFullScreenEnabled === 'boolean' && !doc.mozFullScreenEnabled) return false;
  if (typeof doc.msFullscreenEnabled === 'boolean' && !doc.msFullscreenEnabled) return false;

  return true;
}

async function exitNativeFullscreen(doc: FullscreenDocument) {
  if (doc.exitFullscreen) {
    await doc.exitFullscreen();
  } else if (doc.webkitExitFullscreen) {
    await doc.webkitExitFullscreen();
  } else if (doc.mozCancelFullScreen) {
    await doc.mozCancelFullScreen();
  } else if (doc.msExitFullscreen) {
    await doc.msExitFullscreen();
  }
}

async function requestNativeFullscreen(element: FullscreenElement) {
  if (element.requestFullscreen) {
    await element.requestFullscreen();
  } else if (element.webkitRequestFullscreen) {
    await element.webkitRequestFullscreen();
  } else if (element.mozRequestFullScreen) {
    await element.mozRequestFullScreen();
  } else if (element.msRequestFullscreen) {
    await element.msRequestFullscreen();
  } else {
    throw new Error('Fullscreen API not supported');
  }
}

export function useFullscreen(targetRef?: RefObject<HTMLElement | null>) {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const syncState = useCallback(() => {
    if (typeof document === 'undefined') return;
    const doc = document as FullscreenDocument;
    const nativeEl = getNativeFullscreenElement(doc);
    const targetEl = targetRef?.current || document.documentElement;
    const isCssFallback = targetEl.getAttribute(CSS_FULLSCREEN_ATTR) === 'true';

    if (targetRef?.current) {
      setIsFullscreen(nativeEl === targetRef.current || isCssFallback);
    } else {
      setIsFullscreen(Boolean(nativeEl) || isCssFallback);
    }
  }, [targetRef]);

  useEffect(() => {
    syncState();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const targetEl = targetRef?.current || document.documentElement;
        if (targetEl.getAttribute(CSS_FULLSCREEN_ATTR) === 'true') {
          targetEl.removeAttribute(CSS_FULLSCREEN_ATTR);
          document.body.style.overflow = '';
          window.dispatchEvent(new CustomEvent(FALLBACK_EVENT));
        }
      }
    };

    document.addEventListener('fullscreenchange', syncState);
    document.addEventListener('webkitfullscreenchange', syncState);
    document.addEventListener('mozfullscreenchange', syncState);
    document.addEventListener('MSFullscreenChange', syncState);
    window.addEventListener(FALLBACK_EVENT, syncState);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('fullscreenchange', syncState);
      document.removeEventListener('webkitfullscreenchange', syncState);
      document.removeEventListener('mozfullscreenchange', syncState);
      document.removeEventListener('MSFullscreenChange', syncState);
      window.removeEventListener(FALLBACK_EVENT, syncState);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [syncState, targetRef]);

  useEffect(() => {
    const targetEl = targetRef?.current;
    return () => {
      if (targetEl && targetEl.getAttribute(CSS_FULLSCREEN_ATTR) === 'true') {
        targetEl.removeAttribute(CSS_FULLSCREEN_ATTR);
        document.body.style.overflow = '';
      }
    };
  }, [targetRef]);

  const toggleFullscreen = useCallback(async () => {
    if (typeof document === 'undefined') return;

    const doc = document as FullscreenDocument;
    const targetEl = (targetRef?.current || document.documentElement) as FullscreenElement;
    const nativeEl = getNativeFullscreenElement(doc);
    const isTargetNativeFs = targetRef?.current ? nativeEl === targetRef.current : Boolean(nativeEl);
    const isTargetCssFs = targetEl.getAttribute(CSS_FULLSCREEN_ATTR) === 'true';

    if (isTargetNativeFs) {
      try {
        await exitNativeFullscreen(doc);
      } catch (err) {
        console.warn('Gagal keluar dari mode layar penuh:', err);
      }
      syncState();
      return;
    }

    if (isTargetCssFs) {
      targetEl.removeAttribute(CSS_FULLSCREEN_ATTR);
      document.body.style.overflow = '';
      window.dispatchEvent(new CustomEvent(FALLBACK_EVENT));
      return;
    }

    if (isNativeFullscreenAllowed(doc, targetEl)) {
      try {
        await requestNativeFullscreen(targetEl);
        syncState();
        return;
      } catch (err) {
        console.warn('Native fullscreen diblokir/gagal, beralih ke mode layar penuh CSS:', err);
      }
    }

    targetEl.setAttribute(CSS_FULLSCREEN_ATTR, 'true');
    if (targetRef?.current) {
      document.body.style.overflow = 'hidden';
    }
    window.dispatchEvent(new CustomEvent(FALLBACK_EVENT));
  }, [targetRef, syncState]);

  return { isFullscreen, isSupported: true, toggleFullscreen };
}

interface FullscreenToggleProps {
  targetRef?: RefObject<HTMLElement | null>;
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  showLabel?: boolean;
  className?: string;
}

export default function FullscreenToggle({
  targetRef,
  variant = 'outline',
  size = 'icon',
  showLabel = false,
  className,
}: FullscreenToggleProps) {
  const { isFullscreen, toggleFullscreen } = useFullscreen(targetRef);

  const label = isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh';
  const title = isFullscreen ? 'Keluar dari Mode Layar Penuh (Esc)' : 'Tampilkan Layar Penuh';

  return (
    <Button
      type="button"
      variant={variant}
      size={showLabel ? 'sm' : size}
      onClick={toggleFullscreen}
      title={title}
      aria-label={title}
      aria-pressed={isFullscreen}
      className={cn(
        'transition-colors',
        showLabel ? 'gap-2 justify-start' : '',
        className
      )}
    >
      {isFullscreen ? (
        <Minimize2 className="h-4 w-4 shrink-0" />
      ) : (
        <Maximize2 className="h-4 w-4 shrink-0" />
      )}
      {showLabel && <span>{label}</span>}
    </Button>
  );
}
