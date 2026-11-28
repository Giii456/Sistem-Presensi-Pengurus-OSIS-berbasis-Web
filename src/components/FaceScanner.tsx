'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { getFaceApi, areModelsLoaded, formatDescriptor } from '@/lib/faceApiUtils';
import {
  fetchPengurusOsisWithBiometrics,
  fetchPengurusOsisList,
  fetchPresensiKegiatan,
  fetchActiveKegiatanToday,
  recordPresensiKegiatan,
  isSupabaseConfigured,
} from '@/lib/dataStore';
import { supabase } from '@/lib/supabase';
import { PengurusOsis } from '@/types/database';
import StatusCard, { MatchStatus } from '@/components/StatusCard';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Camera,
  CameraOff,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  Volume2,
  VolumeX,
  FlipHorizontal,
  ScanLine,
  Loader2,
  Info,
  CheckCircle2,
} from 'lucide-react';
import FullscreenToggle from '@/components/FullscreenToggle';
import ThemeToggle from '@/components/ThemeToggle';

interface PengurusMeta {
  id: string;
  nis: string;
  nama: string;
  jabatan: string;
}

interface FaceScannerProps {
  onPresensiSuccess?: (log: any) => void;
  activeKegiatanId?: string | null;
  activeKegiatanName?: string | null;
  dataPengurus?: PengurusOsis[];
}

export default function FaceScanner({
  onPresensiSuccess,
  activeKegiatanId = null,
  activeKegiatanName = null,
  dataPengurus,
}: FaceScannerProps) {
  const scannerContainerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameId = useRef<number | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);

  const faceapiModuleRef = useRef<any>(null);

  const faceMatcherRef = useRef<any>(null);
  const pengurusMapRef = useRef<Map<string, PengurusMeta>>(new Map());
  const lastCooldownRef = useRef<Map<string, number>>(new Map());
  const isDetectingRef = useRef<boolean>(false);
  const lastFaceDetectedTimeRef = useRef<number>(0);
  const activeKegiatanIdRef = useRef<string | null>(activeKegiatanId);
  const activeKegiatanNameRef = useRef<string | null>(activeKegiatanName);

  const attendedSetRef = useRef<Set<string>>(new Set());
  const isSubmittingAttendanceRef = useRef<Set<string>>(new Set());
  const lastUnknownAlertTimeRef = useRef<number>(0);

  useEffect(() => {
    activeKegiatanIdRef.current = activeKegiatanId || null;
    activeKegiatanNameRef.current = activeKegiatanName || null;
  }, [activeKegiatanId, activeKegiatanName]);

  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [initStep, setInitStep] = useState<string>('Memuat model biometrik...');
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isStartingCamera, setIsStartingCamera] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [jumlahWajahKamera, setJumlahWajahKamera] = useState<number>(0);
  const jumlahWajahKameraRef = useRef<number>(0);

  useEffect(() => {
    jumlahWajahKameraRef.current = jumlahWajahKamera;
  }, [jumlahWajahKamera]);

  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isSoundEnabled, setIsSoundEnabled] = useState<boolean>(true);
  const [matchStatus, setMatchStatus] = useState<MatchStatus>({ type: 'idle' });

  const [dynamicToast, setDynamicToast] = useState<{
    type: 'success' | 'warning' | 'info' | 'error';
    title: string;
    message: string;
  } | null>(null);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const showToast = useCallback(
    (toast: { type: 'success' | 'warning' | 'info' | 'error'; title: string; message: string }) => {
      setDynamicToast(toast);
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
      toastTimeoutRef.current = setTimeout(() => {
        setDynamicToast(null);
      }, 4500);
    },
    []
  );

  const [availableDevices, setAvailableDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');

  const playSuccessChime = useCallback(() => {
    if (!isSoundEnabled) return;
    try {
      if (!audioCtxRef.current) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(523.25, now);
      gain1.gain.setValueAtTime(0.12, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.15);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(783.99, now + 0.12);
      gain2.gain.setValueAtTime(0.15, now + 0.12);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.12);
      osc2.stop(now + 0.35);
    } catch (e) {
      console.warn('Audio chime tidak dapat diputar:', e);
    }
  }, [isSoundEnabled]);

  const loadDataPengurus = useCallback(async () => {
    setIsSyncing(true);
    try {
      setInitStep('Menghubungkan ke basis data pengurus OSIS...');
      const faceapi = await getFaceApi();
      if (!faceapi) throw new Error('Face-api tidak tersedia.');
      faceapiModuleRef.current = faceapi;

      setInitStep('Mengambil data biometrik pengurus...');
      let pengurusList: any[] = [];

      if (isSupabaseConfigured()) {
        try {
          const result = await supabase
            .from('pengurus_osis')
            .select('id, nama, nis, jabatan, face_descriptor, status_aktif')
            .not('face_descriptor', 'is', null);

          let data: any[] | null = result.data;
          let error = result.error;

          if (error) {
            const fallbackRes = await supabase
              .from('pengurus_osis')
              .select('id, nama, nis, jabatan, face_descriptor')
              .not('face_descriptor', 'is', null);
            data = fallbackRes.data as any[];
            error = fallbackRes.error;
          }

          if (!error && data && data.length > 0) {
            pengurusList = data.filter((p: any) => p.status_aktif !== false);
          }
        } catch (supErr) {
          console.warn('Query langsung Supabase gagal, mencoba API Route internal:', supErr);
        }
      }

      if (pengurusList.length === 0) {
        try {
          const res = await fetch('/api/pengurus');
          if (res.ok) {
            const json = await res.json();
            if (json.data && Array.isArray(json.data) && json.data.length > 0) {
              pengurusList = json.data.filter((p: any) => p.status_aktif !== false);
            }
          }
        } catch (apiErr) {
          console.warn('API Route /api/pengurus tidak merespon, beralih ke fallback dataStore:', apiErr);
        }
      }

      if (pengurusList.length === 0) {
        const fallbackData = await fetchPengurusOsisWithBiometrics();
        pengurusList = fallbackData;
      }

      console.log('Data pengurus terambil:', pengurusList.length);

      setInitStep('Mengonversi vektor biometrik ke memori browser...');

      const labeledDescriptors = pengurusList
        .filter((p) => {
          if (!p.face_descriptor) return false;
          if (typeof p.face_descriptor === 'string') {
            try {
              const parsed = JSON.parse(p.face_descriptor);
              return Array.isArray(parsed) && parsed.length > 0;
            } catch {
              return false;
            }
          }
          return (
            (Array.isArray(p.face_descriptor) || (p.face_descriptor as any) instanceof Float32Array) &&
            p.face_descriptor.length > 0
          );
        })
        .map((p) => {
          const descriptorArray =
            typeof p.face_descriptor === 'string'
              ? JSON.parse(p.face_descriptor)
              : p.face_descriptor;
          return new faceapi.LabeledFaceDescriptors(
            p.id,
            [new Float32Array(descriptorArray)]
          );
        });

      console.log('Descriptor valid:', labeledDescriptors.length);

      const newMap = new Map<string, PengurusMeta>();
      for (const item of pengurusList) {
        if (item.face_descriptor) {
          newMap.set(item.id, {
            id: item.id,
            nis: item.nis,
            nama: item.nama,
            jabatan: item.jabatan,
          });
        }
      }

      pengurusMapRef.current = newMap;
      setJumlahWajahKamera(labeledDescriptors.length);
      jumlahWajahKameraRef.current = labeledDescriptors.length;

      if (labeledDescriptors.length > 0) {
        faceMatcherRef.current = new faceapi.FaceMatcher(labeledDescriptors, 0.55);
      } else {
        faceMatcherRef.current = null;
      }
    } catch (err: unknown) {
      console.warn('Peringatan saat inisialisasi biometric database:', err);
      pengurusMapRef.current = new Map();
      setJumlahWajahKamera(0);
      jumlahWajahKameraRef.current = 0;
      faceMatcherRef.current = null;
    } finally {
      setIsSyncing(false);
    }
  }, []);

  const loadBiometricDatabase = loadDataPengurus;

  useEffect(() => {
    let isMounted = true;

    const syncBiometricsFromProps = async () => {
      if (dataPengurus === undefined) return;

      if (!dataPengurus || dataPengurus.length === 0) {
        setJumlahWajahKamera(0);
        jumlahWajahKameraRef.current = 0;
        faceMatcherRef.current = null;
        pengurusMapRef.current = new Map();
        return;
      }

      try {
        const faceapi = faceapiModuleRef.current || (await getFaceApi());
        if (!faceapi || !isMounted) return;
        faceapiModuleRef.current = faceapi;

        const validPengurus = dataPengurus.filter((p) => {
          if (!p.face_descriptor) return false;
          if (typeof p.face_descriptor === 'string') {
            try {
              const parsed = JSON.parse(p.face_descriptor);
              return Array.isArray(parsed) && parsed.length > 0;
            } catch {
              return false;
            }
          }
          return (
            (Array.isArray(p.face_descriptor) || (p.face_descriptor as any) instanceof Float32Array) &&
            (p.face_descriptor as any).length > 0
          );
        });

        if (!isMounted) return;

        const validCount = validPengurus.length;
        setJumlahWajahKamera(validCount);
        jumlahWajahKameraRef.current = validCount;

        const newMap = new Map<string, PengurusMeta>();
        for (const item of validPengurus) {
          newMap.set(item.id, {
            id: item.id,
            nis: item.nis,
            nama: item.nama,
            jabatan: item.jabatan,
          });
        }
        pengurusMapRef.current = newMap;

        if (validCount > 0) {
          const labeledDescriptors = validPengurus.map((p) => {
            let descriptorArray: number[];
            if (typeof p.face_descriptor === 'string') {
              descriptorArray = JSON.parse(p.face_descriptor);
            } else if ((p.face_descriptor as any) instanceof Float32Array) {
              descriptorArray = Array.from(p.face_descriptor as any);
            } else {
              descriptorArray = p.face_descriptor as number[];
            }

            return new faceapi.LabeledFaceDescriptors(
              p.id,
              [new Float32Array(descriptorArray)]
            );
          });

          faceMatcherRef.current = new faceapi.FaceMatcher(labeledDescriptors, 0.55);
          console.log(`[FaceScanner] FaceMatcher berhasil diinisialisasi dari props dengan ${labeledDescriptors.length} data wajah.`);
        } else {
          faceMatcherRef.current = null;
        }
      } catch (err) {
        console.error('[FaceScanner] Error saat memproses biometrik dataPengurus props:', err);
        if (isMounted) {
          setJumlahWajahKamera(0);
          jumlahWajahKameraRef.current = 0;
          faceMatcherRef.current = null;
        }
      }
    };

    syncBiometricsFromProps();

    return () => {
      isMounted = false;
    };
  }, [dataPengurus]);

  const loadExistingAttendance = useCallback(async (kegId: string) => {
    try {
      const records = await fetchPresensiKegiatan({ kegiatan_id: kegId });
      const set = new Set<string>();
      for (const r of records) {
        if (r.pengurus_id) {
          set.add(r.pengurus_id);
        }
      }
      attendedSetRef.current = set;
    } catch (err) {
      console.warn('Gagal memuat daftar kehadiran kegiatan:', err);
    }
  }, []);

  useEffect(() => {
    let isCancelled = false;
    if (activeKegiatanId) {
      activeKegiatanIdRef.current = activeKegiatanId;
      activeKegiatanNameRef.current = activeKegiatanName || null;
      loadExistingAttendance(activeKegiatanId);
    } else {
      fetchActiveKegiatanToday().then((active) => {
        if (!isCancelled && active) {
          activeKegiatanIdRef.current = active.id;
          activeKegiatanNameRef.current = active.nama_kegiatan;
          loadExistingAttendance(active.id);
        }
      }).catch((err) => {
        console.warn('Gagal mengambil kegiatan aktif hari ini:', err);
      });
    }

    return () => {
      isCancelled = true;
    };
  }, [activeKegiatanId, activeKegiatanName, loadExistingAttendance]);

  const stopCamera = useCallback(() => {
    isDetectingRef.current = false;
    if (animationFrameId.current) {
      cancelAnimationFrame(animationFrameId.current);
      animationFrameId.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    setIsCameraActive(false);
    setIsStartingCamera(false);
  }, []);

  const isBackCamera = (label: string) => {
    const l = label.toLowerCase();
    return (
      l.includes('back') ||
      l.includes('rear') ||
      l.includes('environment') ||
      l.includes('belakang') ||
      l.includes('utama') ||
      l.includes('main camera') ||
      l.includes('facing back') ||
      l.includes('0, facing back') ||
      l.includes('ultra wide') ||
      l.includes('telephoto')
    );
  };

  const getCameraDevices = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');

      const frontOnly = videoInputs.filter((d) => !isBackCamera(d.label));
      const validInputs = frontOnly.length > 0 ? frontOnly : videoInputs;

      setAvailableDevices(validInputs);
    } catch (err) {
      console.warn('Gagal membaca daftar kamera:', err);
    }
  }, []);

  const startCamera = useCallback(
    async (targetDeviceId?: string) => {
      const devId = typeof targetDeviceId === 'string' ? targetDeviceId : selectedDeviceId;
      setCameraError(null);
      setIsStartingCamera(true);

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
        animationFrameId.current = null;
      }

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Browser ini tidak mendukung akses kamera (WebRTC navigator.mediaDevices API tidak tersedia).'
        );
        setIsStartingCamera(false);
        setIsCameraActive(false);
        return;
      }

      try {
        let stream: MediaStream | null = null;

        if (devId) {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: {
                deviceId: { exact: devId },
                facingMode: 'user',
                width: { ideal: 640 },
                height: { ideal: 480 },
              },
              audio: false,
            });
          } catch {
            stream = null;
          }
        }

        if (!stream) {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: {
                facingMode: 'user',
                width: { ideal: 640 },
                height: { ideal: 480 },
              },
              audio: false,
            });
          } catch {
            stream = await navigator.mediaDevices.getUserMedia({
              video: {
                width: { ideal: 640 },
                height: { ideal: 480 },
              },
              audio: false,
            });
          }
        }

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          try {
            await videoRef.current.play();
          } catch (playErr) {
            console.warn('Autoplay dicegah oleh browser, play() akan diulang via onLoadedMetadata:', playErr);
          }
        }

        setIsCameraActive(true);
        isDetectingRef.current = true;

        const activeTrack = stream.getVideoTracks()[0];
        const activeDeviceId = activeTrack?.getSettings()?.deviceId;
        if (activeDeviceId && !devId) {
          setSelectedDeviceId(activeDeviceId);
        }

        getCameraDevices();
      } catch (err: unknown) {
        console.error('Error saat menyalakan kamera scanner:', err);
        let errorMsg = 'Gagal mengakses webcam/kamera scanner.';

        if (err instanceof DOMException) {
          switch (err.name) {
            case 'NotAllowedError':
            case 'PermissionDeniedError':
              errorMsg =
                'Izin akses kamera ditolak. Harap izinkan akses kamera pada ikon gembok/pengaturan situs di browser Anda.';
              break;
            case 'NotFoundError':
            case 'DevicesNotFoundError':
              errorMsg =
                'Perangkat webcam/kamera tidak ditemukan pada komputer/smartphone Anda.';
              break;
            case 'NotReadableError':
            case 'TrackStartError':
              errorMsg =
                'Kamera sedang digunakan oleh aplikasi lain atau tab browser lain. Harap tutup aplikasi tersebut lalu klik Aktifkan Kamera kembali.';
              break;
            case 'OverconstrainedError':
              errorMsg = 'Spesifikasi resolusi kamera yang diminta tidak didukung oleh hardware.';
              break;
            default:
              errorMsg = `Gagal mengaktifkan kamera: ${err.message}`;
              break;
          }
        } else if (err instanceof Error) {
          errorMsg = err.message;
        }

        setCameraError(errorMsg);
        setIsCameraActive(false);
      } finally {
        setIsStartingCamera(false);
      }
    },
    [selectedDeviceId, getCameraDevices]
  );

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      videoRef.current
        .play()
        .then(() => {
          setIsCameraActive(true);
          isDetectingRef.current = true;
        })
        .catch((err) => {
          console.warn('Autoplay dicegah browser pada loadedmetadata:', err);
        });
    }
  };

  useEffect(() => {
    let isMounted = true;

    async function initializeAll() {
      try {
        setIsInitializing(true);

        const fa = await getFaceApi();
        faceapiModuleRef.current = fa;

        if (dataPengurus === undefined) {
          await loadBiometricDatabase();
        }

        if (navigator.mediaDevices?.enumerateDevices) {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoInputs = devices.filter((d) => d.kind === 'videoinput');
          if (isMounted) {
            const frontOnly = videoInputs.filter((d) => !isBackCamera(d.label));
            const validInputs = frontOnly.length > 0 ? frontOnly : videoInputs;
            setAvailableDevices(validInputs);
          }
        }

        if (isMounted) {
          setIsInitializing(false);
        }
      } catch (err: unknown) {
        console.error('Inisialisasi scanner biometrik gagal:', err);
        if (isMounted) {
          setCameraError(
            err instanceof Error ? err.message : 'Gagal memuat model pengenalan biometrik.'
          );
          setIsInitializing(false);
        }
      }
    }

    initializeAll();

    return () => {
      isMounted = false;
      stopCamera();
    };
  }, [loadBiometricDatabase, stopCamera]);

  useEffect(() => {
    if (!isInitializing && !cameraError && !isCameraActive && !isStartingCamera) {
      startCamera();
    }
  }, [isInitializing, cameraError, isCameraActive, isStartingCamera, startCamera]);

  useEffect(() => {
    let channel: any = null;
    if (isSupabaseConfigured()) {
      try {
        channel = supabase
          .channel('scanner:pengurus_osis_sync')
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'pengurus_osis',
            },
            () => {
              console.log('Perubahan data pengurus_osis terdeteksi via Supabase Realtime, menyinkronkan biometrik...');
              loadBiometricDatabase();
            }
          )
          .subscribe();
      } catch (err) {
        console.warn('Gagal subscribe Supabase Realtime channel:', err);
      }
    }

    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === 'sistem_presensi_pengurus_osis') {
        loadBiometricDatabase();
      }
    };
    window.addEventListener('storage', handleStorageEvent);

    const handleCustomEvent = () => {
      loadBiometricDatabase();
    };
    window.addEventListener('pengurus_biometrics_updated', handleCustomEvent);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel('pengurus_biometrics_channel');
        bc.onmessage = () => {
          loadBiometricDatabase();
        };
      } catch {
      }
    }

    const pollingInterval = setInterval(() => {
      loadBiometricDatabase();
    }, 20000);

    return () => {
      if (channel && isSupabaseConfigured()) {
        try {
          supabase.removeChannel(channel);
        } catch {
        }
      }
      window.removeEventListener('storage', handleStorageEvent);
      window.removeEventListener('pengurus_biometrics_updated', handleCustomEvent);
      if (bc) bc.close();
      clearInterval(pollingInterval);
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, [loadBiometricDatabase]);

  useEffect(() => {
    if (!isSupabaseConfigured() || !activeKegiatanId) return;

    let presensiChannel: any = null;
    try {
      presensiChannel = supabase
        .channel(`scanner:presensi_sync_${activeKegiatanId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'presensi_kegiatan',
            filter: `kegiatan_id=eq.${activeKegiatanId}`,
          },
          (payload) => {
            const newRecord = payload.new as any;
            if (newRecord?.pengurus_id) {
              attendedSetRef.current.add(newRecord.pengurus_id);
            }
          }
        )
        .subscribe();
    } catch (err) {
      console.warn('Gagal subscribe presensi_kegiatan realtime:', err);
    }

    return () => {
      if (presensiChannel) {
        try {
          supabase.removeChannel(presensiChannel);
        } catch {
        }
      }
    };
  }, [activeKegiatanId]);

  const handlePresensiSubmit = useCallback(
    async (pengurusId: string, distance: number, pengurusInfo?: PengurusMeta) => {
      const currentKegId = activeKegiatanIdRef.current;
      if (!currentKegId) {
        showToast({
          type: 'warning',
          title: 'Tidak Ada Kegiatan Aktif',
          message: 'Presensi belum dapat dicatat karena tidak ada kegiatan aktif hari ini.',
        });
        return;
      }

      const now = Date.now();
      const lastTime = lastCooldownRef.current.get(pengurusId) || 0;

      if (now - lastTime < 5000) {
        return;
      }

      if (isSubmittingAttendanceRef.current.has(pengurusId)) {
        return;
      }

      const accuracyPercent = Math.max(0, Math.min(99, Math.round((1 - distance * 0.75) * 100)));

      if (attendedSetRef.current.has(pengurusId)) {
        lastCooldownRef.current.set(pengurusId, now);
        showToast({
          type: 'warning',
          title: 'Anda sudah absen',
          message: `${pengurusInfo?.nama || 'Pengurus'} sudah tercatat hadir pada kegiatan ini.`,
        });
        setMatchStatus({
          type: 'already_attended',
          nama: pengurusInfo?.nama,
          jabatan: pengurusInfo?.jabatan,
          score: accuracyPercent,
          message: 'Anda sudah absen',
          kegiatan: activeKegiatanNameRef.current || undefined,
        });
        return;
      }

      isSubmittingAttendanceRef.current.add(pengurusId);
      lastCooldownRef.current.set(pengurusId, now);

      try {
        if (isSupabaseConfigured()) {
          const { data: existingRecord } = await supabase
            .from('presensi_kegiatan')
            .select('id, waktu_hadir, status_kehadiran')
            .eq('kegiatan_id', currentKegId)
            .eq('pengurus_id', pengurusId)
            .maybeSingle();

          if (existingRecord) {
            attendedSetRef.current.add(pengurusId);
            showToast({
              type: 'warning',
              title: 'Anda sudah absen',
              message: `${pengurusInfo?.nama || 'Pengurus'} sudah memiliki riwayat presensi di kegiatan ini.`,
            });
            setMatchStatus({
              type: 'already_attended',
              nama: pengurusInfo?.nama,
              jabatan: pengurusInfo?.jabatan,
              score: accuracyPercent,
              message: 'Anda sudah absen',
              kegiatan: activeKegiatanNameRef.current || undefined,
            });
            return;
          }
        }

        const waktuHadir = new Date().toISOString();
        const payload = {
          pengurus_id: pengurusId,
          kegiatan_id: currentKegId,
          waktu_hadir: waktuHadir,
          status_kehadiran: 'Hadir',
          face_similarity: parseFloat((1 - distance).toFixed(4)),
        };

        let presensiResult: any = null;

        if (isSupabaseConfigured()) {
          const { data: inserted, error: insertError } = await supabase
            .from('presensi_kegiatan')
            .insert(payload)
            .select(`
              id,
              kegiatan_id,
              pengurus_id,
              waktu_hadir,
              status_kehadiran,
              face_similarity,
              pengurus:pengurus_osis(id, nama, nis, jabatan),
              kegiatan:kegiatan(id, nama_kegiatan, tanggal)
            `)
            .single();

          if (insertError) {
            if (
              insertError.code === '23505' ||
              insertError.message?.toLowerCase().includes('duplicate') ||
              insertError.message?.toLowerCase().includes('unique')
            ) {
              attendedSetRef.current.add(pengurusId);
              showToast({
                type: 'warning',
                title: 'Anda sudah absen',
                message: `${pengurusInfo?.nama || 'Pengurus'} sudah tercatat hadir pada kegiatan ini.`,
              });
              return;
            }
            throw insertError;
          }

          presensiResult = inserted;
        } else {
          const fallback = await recordPresensiKegiatan(
            currentKegId,
            pengurusId,
            parseFloat((1 - distance).toFixed(4)),
            'Hadir'
          );
          if (fallback.alreadyAttended) {
            attendedSetRef.current.add(pengurusId);
            showToast({
              type: 'warning',
              title: 'Anda sudah absen',
              message: `${pengurusInfo?.nama || 'Pengurus'} sudah tercatat hadir.`,
            });
            return;
          }
          presensiResult = fallback.record;
        }

        attendedSetRef.current.add(pengurusId);
        playSuccessChime();

        const namaPengurus = pengurusInfo?.nama || presensiResult?.pengurus?.nama || 'Pengurus';
        showToast({
          type: 'success',
          title: 'Presensi Berhasil!',
          message: `Absen Berhasil: ${namaPengurus}`,
        });

        const timeString = new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });

        setMatchStatus({
          type: 'success',
          nama: namaPengurus,
          jabatan: pengurusInfo?.jabatan || presensiResult?.pengurus?.jabatan,
          score: accuracyPercent,
          timestamp: timeString,
          kegiatan: activeKegiatanNameRef.current || undefined,
        });

        if (onPresensiSuccess) {
          onPresensiSuccess({
            ...presensiResult,
            kegiatan_id: currentKegId,
            kegiatan_nama: activeKegiatanNameRef.current,
          });
        }
      } catch (err: unknown) {
        console.error('[FaceScanner] Error submit presensi:', err);
        showToast({
          type: 'error',
          title: 'Gagal Mencatat Absen',
          message: err instanceof Error ? err.message : 'Terjadi kendala saat menyimpan data ke Supabase.',
        });
      } finally {
        isSubmittingAttendanceRef.current.delete(pengurusId);
      }
    },
    [playSuccessChime, showToast, onPresensiSuccess]
  );

  useEffect(() => {
    let isSubscribed = true;
    let lastScanTime = 0;

    const runContinuousScan = async () => {
      if (!isSubscribed) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;
      const faceapi = faceapiModuleRef.current;

      if (
        video &&
        video.readyState >= 2 &&
        !video.paused &&
        !video.ended &&
        isDetectingRef.current &&
        isCameraActive &&
        faceapi &&
        areModelsLoaded()
      ) {
        const now = Date.now();
        if (now - lastScanTime > 180) {
          lastScanTime = now;

          try {
            const displaySize = {
              width: video.videoWidth || 640,
              height: video.videoHeight || 480,
            };

            if (canvas) {
              faceapi.matchDimensions(canvas, displaySize);
              const ctx = canvas.getContext('2d');

              if (ctx) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);

                const detection = await faceapi
                  .detectSingleFace(
                    video,
                    new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 })
                  )
                  .withFaceLandmarks()
                  .withFaceDescriptor();

                if (detection) {
                  lastFaceDetectedTimeRef.current = now;
                  const resizedDetection = faceapi.resizeResults(detection, displaySize);
                  const box = resizedDetection.detection.box;

                  if (jumlahWajahKameraRef.current === 0 || !faceMatcherRef.current) {
                    ctx.lineWidth = 2;
                    ctx.strokeStyle = '#f59e0b';
                    ctx.fillStyle = 'rgba(245, 158, 11, 0.15)';
                    ctx.strokeRect(box.x, box.y, box.width, box.height);
                    ctx.fillRect(box.x, box.y, box.width, box.height);

                    const labelText = 'Memuat Data Biometrik...';
                    ctx.font = 'bold 12px sans-serif';
                    const textWidth = ctx.measureText(labelText).width;
                    ctx.fillStyle = '#d97706';
                    ctx.fillRect(box.x, box.y - 22, textWidth + 14, 22);
                    ctx.fillStyle = '#ffffff';
                    ctx.fillText(labelText, box.x + 7, box.y - 6);
                    return;
                  }

                  const bestMatch = faceMatcherRef.current.findBestMatch(detection.descriptor);
                  const isRecognized = bestMatch.label !== 'unknown' && bestMatch.distance < 0.55;

                  if (isRecognized) {
                    const pengurusId = bestMatch.label;
                    const pengurusInfo = pengurusMapRef.current.get(pengurusId);
                    const rawDistance = bestMatch.distance;
                    const accuracyPercent = Math.max(
                      0,
                      Math.min(99, Math.round((1 - rawDistance * 0.75) * 100))
                    );

                    const isAlreadyAttended = attendedSetRef.current.has(pengurusId);

                    if (isAlreadyAttended) {
                      ctx.lineWidth = 3;
                      ctx.strokeStyle = '#3b82f6';
                      ctx.fillStyle = 'rgba(59, 130, 246, 0.15)';
                      ctx.strokeRect(box.x, box.y, box.width, box.height);
                      ctx.fillRect(box.x, box.y, box.width, box.height);

                      const labelText = `${pengurusInfo?.nama || 'Pengurus'} (Sudah Absen)`;
                      ctx.font = 'bold 13px sans-serif';
                      const textWidth = ctx.measureText(labelText).width;
                      ctx.fillStyle = '#2563eb';
                      ctx.fillRect(box.x, box.y - 24, textWidth + 16, 24);
                      ctx.fillStyle = '#ffffff';
                      ctx.fillText(labelText, box.x + 8, box.y - 7);

                      handlePresensiSubmit(pengurusId, rawDistance, pengurusInfo);
                    } else {
                      ctx.lineWidth = 3;
                      ctx.strokeStyle = '#22c55e';
                      ctx.fillStyle = 'rgba(34, 197, 94, 0.2)';
                      ctx.strokeRect(box.x, box.y, box.width, box.height);
                      ctx.fillRect(box.x, box.y, box.width, box.height);

                      const labelText = `${pengurusInfo?.nama || 'Pengurus'} (${accuracyPercent}%)`;
                      ctx.font = 'bold 13px sans-serif';
                      const textWidth = ctx.measureText(labelText).width;
                      ctx.fillStyle = '#16a34a';
                      ctx.fillRect(box.x, box.y - 24, textWidth + 16, 24);
                      ctx.fillStyle = '#ffffff';
                      ctx.fillText(labelText, box.x + 8, box.y - 7);

                      handlePresensiSubmit(pengurusId, rawDistance, pengurusInfo);
                    }
                  } else {
                    ctx.lineWidth = 3;
                    ctx.strokeStyle = '#f59e0b';
                    ctx.fillStyle = 'rgba(245, 158, 11, 0.15)';
                    ctx.strokeRect(box.x, box.y, box.width, box.height);
                    ctx.fillRect(box.x, box.y, box.width, box.height);

                    const labelText = 'Wajah Tidak Dikenali';
                    ctx.font = 'bold 12px sans-serif';
                    const textWidth = ctx.measureText(labelText).width;
                    ctx.fillStyle = '#d97706';
                    ctx.fillRect(box.x, box.y - 22, textWidth + 14, 22);
                    ctx.fillStyle = '#ffffff';
                    ctx.fillText(labelText, box.x + 7, box.y - 6);

                    setMatchStatus({
                      type: 'unknown',
                      message: 'Wajah tidak dikenali atau belum terdaftar. Silakan hubungi admin OSIS.',
                    });

                    if (now - lastUnknownAlertTimeRef.current > 4000) {
                      lastUnknownAlertTimeRef.current = now;
                      showToast({
                        type: 'warning',
                        title: 'Wajah Tidak Dikenali',
                        message: 'Wajah tidak dikenali atau belum terdaftar. Silakan hubungi admin OSIS.',
                      });
                    }
                  }
                } else {
                  if (now - lastFaceDetectedTimeRef.current > 3500) {
                    setMatchStatus((prev) => {
                      if (prev.type === 'unknown') {
                        return { type: 'idle' };
                      }
                      return prev;
                    });
                  }
                }
              }
            }
          } catch {
          }
        }
      }

      if (isSubscribed && isCameraActive) {
        animationFrameId.current = requestAnimationFrame(runContinuousScan);
      }
    };

    if (isCameraActive) {
      animationFrameId.current = requestAnimationFrame(runContinuousScan);
    }

    return () => {
      isSubscribed = false;
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      }
    };
  }, [isCameraActive, handlePresensiSubmit, showToast]);

  return (
    <div
      ref={scannerContainerRef}
      className="group w-full flex flex-col items-center justify-center [&:fullscreen]:w-full [&:fullscreen]:h-full [&:fullscreen]:bg-slate-50 [&:fullscreen]:dark:bg-slate-950 [&:fullscreen]:p-4 [&:fullscreen]:sm:p-8 [&:fullscreen]:overflow-y-auto [&[data-css-fullscreen='true']]:fixed [&[data-css-fullscreen='true']]:inset-0 [&[data-css-fullscreen='true']]:z-[9999] [&[data-css-fullscreen='true']]:w-screen [&[data-css-fullscreen='true']]:h-screen [&[data-css-fullscreen='true']]:bg-slate-50 [&[data-css-fullscreen='true']]:dark:bg-slate-950 [&[data-css-fullscreen='true']]:p-4 [&[data-css-fullscreen='true']]:sm:p-8 [&[data-css-fullscreen='true']]:overflow-y-auto"
    >
      <div className="w-full max-w-sm mx-auto flex flex-col items-center space-y-3 group-[:fullscreen]:max-w-2xl group-[[data-css-fullscreen='true']]:max-w-2xl">
      {dynamicToast && (
        <Alert
          variant={dynamicToast.type === 'error' ? 'destructive' : 'default'}
          className={`p-2.5 text-xs w-full transition-all animate-in fade-in slide-in-from-top-1 ${
            dynamicToast.type === 'warning'
              ? 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200'
              : dynamicToast.type === 'info'
              ? 'border-blue-400 bg-blue-50 text-blue-900 dark:border-blue-700 dark:bg-blue-950/50 dark:text-blue-200'
              : dynamicToast.type === 'success'
              ? 'border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200'
              : ''
          }`}
        >
          <div className="flex items-center gap-2">
            {dynamicToast.type === 'warning' ? (
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
            ) : dynamicToast.type === 'info' ? (
              <Info className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            )}
            <div className="min-w-0 flex-1">
              <span className="font-bold block text-xs">{dynamicToast.title}</span>
              <span className="text-[11px] opacity-90">{dynamicToast.message}</span>
            </div>
          </div>
        </Alert>
      )}

      {cameraError && (
        <Alert variant="destructive" className="p-2.5 text-xs w-full">
          <AlertCircle className="h-3.5 w-3.5" />
          <AlertTitle className="text-xs font-bold">Kendala Akses Kamera</AlertTitle>
          <AlertDescription className="mt-1 flex items-center justify-between gap-2 text-[11px]">
            <span className="truncate">{cameraError}</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => startCamera()}
              disabled={isStartingCamera}
              className="h-6 px-2 text-[10px] bg-white text-slate-900 shrink-0"
            >
              {isStartingCamera ? (
                <>
                  <RefreshCw className="mr-1 h-3 w-3 animate-spin" />
                  Mencoba...
                </>
              ) : (
                'Coba Lagi'
              )}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border-2 border-slate-200 bg-slate-950 shadow-md dark:border-slate-800">
        {isInitializing && (
          <div className="absolute inset-0 z-30 flex h-full w-full flex-col items-center justify-center p-4 text-center text-white bg-slate-950">
            <RefreshCw className="h-6 w-6 animate-spin text-blue-500 mb-2" />
            <h4 className="text-xs font-bold text-slate-100">Memulai Scanner Biometrik</h4>
            <p className="mt-0.5 text-[10px] text-slate-400">{initStep}</p>
          </div>
        )}

        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onLoadedMetadata={handleLoadedMetadata}
          className={`absolute inset-0 h-full w-full object-cover -scale-x-100 transition-opacity duration-300 ${
            isCameraActive ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none'
          }`}
        />
        <canvas
          ref={canvasRef}
          className={`absolute inset-0 h-full w-full -scale-x-100 pointer-events-none transition-opacity duration-300 ${
            isCameraActive ? 'opacity-100 z-20' : 'opacity-0'
          }`}
        />

        {isCameraActive && (
          <div className="absolute inset-0 z-20 pointer-events-none">
            <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-blue-400 to-transparent opacity-80 shadow-[0_0_8px_rgba(59,130,246,0.8)] animate-pulse" />

            <div className="absolute inset-0 flex items-center justify-center">
              <div className="h-28 w-24 sm:h-32 sm:w-28 rounded-2xl border border-dashed border-white/35 transition-all shadow-[0_0_10px_rgba(255,255,255,0.08)]" />
            </div>

            <div className="absolute top-2 left-2 right-2 flex items-center justify-between pointer-events-auto">
              <Badge
                variant="secondary"
                className="bg-black/60 text-white backdrop-blur-md border-white/20 gap-1 py-0.5 px-2 text-[10px]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="font-mono text-[10px]">{jumlahWajahKamera} Wajah Terdaftar</span>
              </Badge>

              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={async () => {
                    await loadDataPengurus();
                    showToast({
                      type: 'info',
                      title: 'Sinkronisasi Wajah Selesai',
                      message: 'Data biometrik berhasil diperbarui dari database.',
                    });
                  }}
                  disabled={isSyncing}
                  className="h-6 w-6 rounded-full bg-black/60 text-white hover:bg-black/80 backdrop-blur-md"
                  title="Sinkronkan Ulang Biometrik dari Database"
                >
                  <RefreshCw className={`h-3 w-3 ${isSyncing ? 'animate-spin text-blue-400' : ''}`} />
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsSoundEnabled(!isSoundEnabled)}
                  className="h-6 w-6 rounded-full bg-black/60 text-white hover:bg-black/80 backdrop-blur-md"
                  title={isSoundEnabled ? 'Matikan Suara Beep' : 'Nyalakan Suara Beep'}
                >
                  {isSoundEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3 text-slate-400" />}
                </Button>

                <ThemeToggle
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 rounded-full bg-black/60 text-white hover:bg-black/80 backdrop-blur-md [&_svg]:h-3 [&_svg]:w-3 [&_svg]:text-white"
                />

                <FullscreenToggle
                  targetRef={scannerContainerRef}
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 rounded-full bg-black/60 text-white hover:bg-black/80 backdrop-blur-md [&_svg]:h-3 [&_svg]:w-3"
                />

                {availableDevices.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      const nextIdx =
                        (availableDevices.findIndex((d) => d.deviceId === selectedDeviceId) + 1) %
                        availableDevices.length;
                      const nextDevice = availableDevices[nextIdx];
                      if (nextDevice) {
                        setSelectedDeviceId(nextDevice.deviceId);
                        startCamera(nextDevice.deviceId);
                      }
                    }}
                    className="h-6 w-6 rounded-full bg-black/60 text-white hover:bg-black/80 backdrop-blur-md"
                    title="Ganti Perangkat Kamera Depan"
                  >
                    <FlipHorizontal className="h-3 w-3" />
                  </Button>
                )}
              </div>
            </div>

            <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-[10px] text-white/90 bg-black/60 backdrop-blur-md px-2.5 py-0.5 rounded-md border border-white/10">
              <div className="flex items-center gap-1">
                <ScanLine className="h-3 w-3 text-blue-400 animate-pulse" />
                <span>Pemindai Aktif</span>
              </div>
              <span className="font-mono text-[10px] text-slate-300">Presensi Presisi</span>
            </div>
          </div>
        )}

        {!isCameraActive && !isInitializing && (
          <div className="absolute inset-0 z-20 flex h-full w-full flex-col items-center justify-center p-3 text-center text-slate-400 bg-slate-950">
            <div className="mb-1.5 rounded-full bg-slate-900 p-2 border border-slate-800">
              {isStartingCamera ? (
                <Loader2 className="h-5 w-5 text-blue-400 animate-spin" />
              ) : (
                <CameraOff className="h-5 w-5 text-slate-500" />
              )}
            </div>
            <h4 className="text-xs font-semibold text-slate-200">
              {isStartingCamera ? 'Membuka Kamera...' : 'Kamera Scanner Nonaktif'}
            </h4>
            <p className="mt-0.5 text-[10px] text-slate-400 max-w-[220px] leading-tight">
              {isStartingCamera
                ? 'Sedang menghubungkan ke stream webcam...'
                : 'Nyalakan kamera untuk mengaktifkan presensi wajah otomatis.'}
            </p>
            <Button
              type="button"
              size="sm"
              onClick={() => startCamera()}
              disabled={isStartingCamera}
              className="mt-2 h-7 px-3 text-xs bg-blue-600 hover:bg-blue-700 text-white"
            >
              {isStartingCamera ? (
                <>
                  <Loader2 className="mr-1.5 h-3 w-3 animate-spin text-white" />
                  Menyalakan...
                </>
              ) : (
                <>
                  <Camera className="mr-1.5 h-3 w-3 text-white" />
                  Aktifkan Kamera
                </>
              )}
            </Button>
          </div>
        )}
      </div>

      <div className="w-full flex items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-1.5">
          {isCameraActive ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={stopCamera}
              className="h-8 text-xs border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              <CameraOff className="mr-1.5 h-3.5 w-3.5 text-rose-500" />
              Hentikan Kamera
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={() => startCamera()}
              disabled={isStartingCamera}
              className="h-8 text-xs bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
            >
              {isStartingCamera ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Menyalakan...
                </>
              ) : (
                <>
                  <Camera className="mr-1.5 h-3.5 w-3.5" />
                  Mulai Kamera
                </>
              )}
            </Button>
          )}

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={async () => {
              await loadDataPengurus();
              showToast({
                type: 'info',
                title: 'Sinkronisasi Wajah Selesai',
                message: 'Data biometrik pengurus berhasil diperbarui dari database.',
              });
            }}
            disabled={isSyncing}
            title="Sinkronkan ulang data biometrik dari database pengurus"
            className="h-8 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <RefreshCw className={`mr-1 h-3 w-3 ${isSyncing ? 'animate-spin text-blue-500' : ''}`} />
            {isSyncing ? 'Menyinkronkan...' : 'Sinkron Wajah'}
          </Button>
        </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 whitespace-nowrap">
              Akurasi &gt; 85%
            </span>
            <FullscreenToggle
              targetRef={scannerContainerRef}
              variant="outline"
              size="icon"
              className="h-8 w-8 rounded-lg border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            />
          </div>
        </div>

        <div className="w-full">
          <StatusCard status={matchStatus} />
        </div>
      </div>
    </div>
  );
}
