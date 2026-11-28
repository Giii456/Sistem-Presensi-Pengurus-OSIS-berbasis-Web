'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { saveNewPengurus } from '@/lib/dataStore';
import { getFaceApi, areModelsLoaded } from '@/lib/faceApiUtils';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Camera,
  CameraOff,
  Scan,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  Loader2,
  Sparkles,
  ShieldCheck,
  UserPlus,
  IdCard,
  User,
  Briefcase,
  Layers,
} from 'lucide-react';

export interface FaceRegistrationProps {
  onSuccess?: (registeredData: {
    id: string;
    nama: string;
    nis: string;
    jabatan: string;
  }) => void;
  className?: string;
  autoStartCamera?: boolean;
}

const JABATAN_OPTIONS = [
  'Ketua Umum OSIS',
  'Wakil Ketua OSIS',
  'Sekretaris 1',
  'Sekretaris 2',
  'Bendahara 1',
  'Bendahara 2',
  'Ketua Sekbid 1 (Ketaqwaan & Rohis)',
  'Ketua Sekbid 2 (Budi Pekerti & Karakter)',
  'Ketua Sekbid 3 (Kepemimpinan & Bela Negara)',
  'Ketua Sekbid 4 (Prestasi Akademik & Seni)',
  'Ketua Sekbid 5 (Teknologi Informasi & Komunikasi)',
  'Ketua Sekbid 6 (Olahraga & Kesehatan)',
  'Ketua Sekbid 7 (Apresiasi Sastra & Budaya)',
  'Ketua Sekbid 8 (Kewirausahaan)',
  'Anggota Sekbid OSIS',
  'Lainnya',
];

export default function FaceRegistration({
  onSuccess,
  className = '',
  autoStartCamera = true,
}: FaceRegistrationProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isLoadingCamera, setIsLoadingCamera] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [isModelLoading, setIsModelLoading] = useState<boolean>(true);
  const [modelError, setModelError] = useState<string | null>(null);

  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [liveFaceDetected, setLiveFaceDetected] = useState<boolean>(false);
  const [scanWarning, setScanWarning] = useState<string | null>(null);

  const [faceDescriptor, setFaceDescriptor] = useState<number[] | null>(null);
  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState<string | null>(null);
  const [confidenceScore, setConfidenceScore] = useState<number | null>(null);

  const [nama, setNama] = useState<string>('');
  const [nis, setNis] = useState<string>('');
  const [jabatan, setJabatan] = useState<string>(JABATAN_OPTIONS[0]);
  const [customJabatan, setCustomJabatan] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successDialogOpen, setSuccessDialogOpen] = useState<boolean>(false);
  const [lastRegisteredUser, setLastRegisteredUser] = useState<{
    nama: string;
    nis: string;
    jabatan: string;
  } | null>(null);

  const stopCamera = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.stop();
      });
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
    setIsLoadingCamera(false);
    setLiveFaceDetected(false);
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraError(null);
    setScanWarning(null);
    setIsLoadingCamera(true);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Browser ini tidak mendukung akses kamera (WebRTC mediaDevices API tidak tersedia).');
      setIsLoadingCamera(false);
      return;
    }

    try {
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      };

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (constraintErr) {
        console.warn('Fallback ke constraint video standar:', constraintErr);
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch (playErr) {
          console.warn('Play error:', playErr);
        }
      }

      setIsCameraActive(true);
      setCameraError(null);
    } catch (err: unknown) {
      console.error('Error WebRTC getUserMedia:', err);
      let errorMsg = 'Gagal mengakses webcam/kamera depan.';

      if (err instanceof DOMException) {
        switch (err.name) {
          case 'NotAllowedError':
          case 'PermissionDeniedError':
            errorMsg = 'Akses kamera ditolak. Harap berikan izin akses kamera di browser Anda.';
            break;
          case 'NotFoundError':
          case 'DevicesNotFoundError':
            errorMsg = 'Kamera tidak ditemukan di perangkat ini.';
            break;
          case 'NotReadableError':
          case 'TrackStartError':
            errorMsg = 'Kamera sedang digunakan oleh aplikasi lain atau sistem operasi.';
            break;
          case 'OverconstrainedError':
            errorMsg = 'Spesifikasi resolusi/kamera tidak didukung oleh perangkat.';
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
      setIsLoadingCamera(false);
    }
  }, [stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    let isMounted = true;

    async function initModels() {
      try {
        setIsModelLoading(true);
        setModelError(null);
        await getFaceApi();
        if (isMounted) {
          setIsModelLoading(false);
        }
      } catch (err: unknown) {
        console.error('Gagal memuat model face-api.js:', err);
        if (isMounted) {
          setModelError(
            'Gagal memuat model pengenalan wajah dari /models. Pastikan file model weights sudah tersedia di folder public/models.'
          );
          setIsModelLoading(false);
        }
      }
    }

    initModels();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (autoStartCamera && !isModelLoading && !modelError && !faceDescriptor && !isCameraActive) {
      timer = setTimeout(() => {
        startCamera();
      }, 250);
    }

    return () => {
      clearTimeout(timer);
    };
  }, [autoStartCamera, isModelLoading, modelError, faceDescriptor, isCameraActive, startCamera]);

  useEffect(() => {
    let isSubscribed = true;
    let lastTime = 0;

    const trackFaceLoop = async () => {
      if (!isSubscribed) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (
        video &&
        video.readyState >= 2 &&
        !video.paused &&
        !video.ended &&
        areModelsLoaded() &&
        !faceDescriptor &&
        isCameraActive
      ) {
        const now = Date.now();
        if (now - lastTime > 200) {
          lastTime = now;
          try {
            const faceapi = await import('face-api.js');
            const displaySize = {
              width: video.videoWidth || 640,
              height: video.videoHeight || 480,
            };

            if (canvas) {
              faceapi.matchDimensions(canvas, displaySize);
              const options = new faceapi.TinyFaceDetectorOptions({
                inputSize: 224,
                scoreThreshold: 0.5,
              });

              const detection = await faceapi.detectSingleFace(video, options);

              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);

                if (detection) {
                  setLiveFaceDetected(true);
                  const resized = faceapi.resizeResults(detection, displaySize);
                  const { x, y, width, height } = resized.box;

                  ctx.lineWidth = 2.5;
                  ctx.strokeStyle = '#10b981';
                  ctx.strokeRect(x, y, width, height);

                  const cornerLen = Math.min(20, width / 4);
                  ctx.lineWidth = 3.5;
                  ctx.strokeStyle = '#34d399';

                  ctx.beginPath();
                  ctx.moveTo(x, y + cornerLen);
                  ctx.lineTo(x, y);
                  ctx.lineTo(x + cornerLen, y);
                  ctx.stroke();

                  ctx.beginPath();
                  ctx.moveTo(x + width - cornerLen, y);
                  ctx.lineTo(x + width, y);
                  ctx.lineTo(x + width, y + cornerLen);
                  ctx.stroke();

                  ctx.beginPath();
                  ctx.moveTo(x, y + height - cornerLen);
                  ctx.lineTo(x, y + height);
                  ctx.lineTo(x + cornerLen, y + height);
                  ctx.stroke();

                  ctx.beginPath();
                  ctx.moveTo(x + width - cornerLen, y + height);
                  ctx.lineTo(x + width, y + height);
                  ctx.lineTo(x + width, y + height - cornerLen);
                  ctx.stroke();
                } else {
                  setLiveFaceDetected(false);
                }
              }
            }
          } catch {
          }
        }
      }

      if (isSubscribed && isCameraActive && !faceDescriptor) {
        animFrameRef.current = requestAnimationFrame(trackFaceLoop);
      }
    };

    if (isCameraActive && !faceDescriptor) {
      animFrameRef.current = requestAnimationFrame(trackFaceLoop);
    }

    return () => {
      isSubscribed = false;
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [isCameraActive, faceDescriptor]);

  const handleCaptureFaceSample = async () => {
    if (!videoRef.current || !isCameraActive) {
      setScanWarning('Kamera belum aktif. Nyalakan kamera terlebih dahulu.');
      return;
    }

    setIsScanning(true);
    setScanWarning(null);

    try {
      const faceapi = await import('face-api.js');
      const video = videoRef.current;

      const allDetections = await faceapi.detectAllFaces(
        video,
        new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 })
      );

      if (!allDetections || allDetections.length === 0 || allDetections.length > 1) {
        setScanWarning('Pastikan wajah terlihat jelas dan hanya satu orang di depan kamera!');
        setIsScanning(false);
        return;
      }

      const detection = await faceapi
        .detectSingleFace(
          video,
          new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 })
        )
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        setScanWarning('Pastikan wajah terlihat jelas dan hanya satu orang di depan kamera!');
        setIsScanning(false);
        return;
      }

      const descriptorArray = Array.from(detection.descriptor) as number[];
      const accuracy = Math.round(detection.detection.score * 100);

      const snapshotCanvas = document.createElement('canvas');
      snapshotCanvas.width = video.videoWidth || 640;
      snapshotCanvas.height = video.videoHeight || 480;
      const ctx = snapshotCanvas.getContext('2d');

      let previewUrl = '';
      if (ctx) {
        ctx.translate(snapshotCanvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, snapshotCanvas.width, snapshotCanvas.height);
        previewUrl = snapshotCanvas.toDataURL('image/jpeg', 0.9);
      }

      setFaceDescriptor(descriptorArray);
      setCapturedPhotoUrl(previewUrl);
      setConfidenceScore(accuracy);
      setScanWarning(null);

      stopCamera();
    } catch (err: unknown) {
      console.error('Error ekstraksi wajah:', err);
      setScanWarning(
        `Terjadi kendala saat memproses biometrik: ${
          err instanceof Error ? err.message : 'Kesalahan sistem'
        }`
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleResetCapture = () => {
    setFaceDescriptor(null);
    setCapturedPhotoUrl(null);
    setConfidenceScore(null);
    setScanWarning(null);
    startCamera();
  };

  const finalJabatan = jabatan === 'Lainnya' ? customJabatan.trim() : jabatan.trim();

  const isFormValid = Boolean(
    nama.trim().length > 0 &&
    nis.trim().length > 0 &&
    finalJabatan.length > 0 &&
    faceDescriptor !== null &&
    faceDescriptor.length === 128
  );

  const handleSubmitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!isFormValid || !faceDescriptor) {
      setFormError('Harap lengkapi seluruh field formulir dan ambil sampel wajah biometrik terlebih dahulu.');
      return;
    }

    setIsSubmitting(true);

    try {
      const saved = await saveNewPengurus(
        nis.trim(),
        nama.trim(),
        finalJabatan,
        faceDescriptor
      );

      const savedUser = {
        nama: nama.trim(),
        nis: nis.trim(),
        jabatan: finalJabatan,
      };

      setLastRegisteredUser(savedUser);
      setSuccessDialogOpen(true);

      if (onSuccess && saved) {
        onSuccess({
          id: saved.id,
          nama: saved.nama_lengkap,
          nis: saved.nis,
          jabatan: saved.jabatan,
        });
      }

      setNama('');
      setNis('');
      setJabatan(JABATAN_OPTIONS[0]);
      setCustomJabatan('');
      setFaceDescriptor(null);
      setCapturedPhotoUrl(null);
      setConfidenceScore(null);
    } catch (err: unknown) {
      console.error('Error simpan data pengurus:', err);
      setFormError(
        err instanceof Error ? err.message : 'Terjadi kendala saat menyimpan data ke database.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={`space-y-6 ${className}`}>
      {modelError && (
        <Alert variant="destructive" className="border-red-500/50 bg-red-50 dark:bg-red-950/40">
          <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400" />
          <AlertTitle className="font-semibold text-red-800 dark:text-red-200">
            Model AI Belum Siap
          </AlertTitle>
          <AlertDescription className="text-sm text-red-700 dark:text-red-300">
            {modelError}
          </AlertDescription>
        </Alert>
      )}

      {cameraError && (
        <Alert variant="destructive" className="border-amber-500/50 bg-amber-50 dark:bg-amber-950/40 animate-in fade-in">
          <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
          <AlertTitle className="font-semibold text-amber-800 dark:text-amber-200">
            Kendala Akses Kamera
          </AlertTitle>
          <AlertDescription className="text-sm text-amber-700 dark:text-amber-300">
            {cameraError}
          </AlertDescription>
        </Alert>
      )}

      {scanWarning && (
        <Alert variant="destructive" className="border-red-500/50 bg-red-50 dark:bg-red-950/40 animate-in fade-in">
          <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
          <AlertTitle className="font-semibold text-red-800 dark:text-red-200">
            Peringatan Deteksi Wajah
          </AlertTitle>
          <AlertDescription className="text-sm text-red-700 dark:text-red-300">
            {scanWarning}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 flex flex-col space-y-4">
          <Card className="overflow-hidden border-slate-200/80 shadow-md dark:border-slate-800 dark:bg-slate-900/90">
            <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="rounded-lg bg-blue-500/10 p-2 text-blue-600 dark:text-blue-400">
                    <Scan className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-semibold">
                      Perekaman Wajah Biometrik
                    </CardTitle>
                    <CardDescription className="text-xs">
                      WebRTC Front Camera &bull; face-api.js TinyFaceDetector
                    </CardDescription>
                  </div>
                </div>

                {isModelLoading ? (
                  <Badge variant="outline" className="animate-pulse bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                    Memuat AI...
                  </Badge>
                ) : faceDescriptor ? (
                  <Badge className="bg-emerald-600 text-white">
                    <CheckCircle2 className="mr-1 h-3 w-3" />
                    Wajah Terkunci
                  </Badge>
                ) : isCameraActive ? (
                  <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                    <span className="mr-1.5 h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    {liveFaceDetected ? 'Wajah Terdeteksi' : 'Posisikan Wajah'}
                  </Badge>
                ) : (
                  <Badge variant="secondary">Kamera Nonaktif</Badge>
                )}
              </div>
            </CardHeader>

            <CardContent className="p-4 sm:p-5">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border-2 border-slate-300 bg-slate-950 shadow-inner dark:border-slate-800">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-cover -scale-x-100 transition-opacity duration-300 ${
                    isCameraActive && !faceDescriptor ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none absolute inset-0'
                  }`}
                />

                <canvas
                  ref={canvasRef}
                  className={`absolute inset-0 h-full w-full -scale-x-100 pointer-events-none transition-opacity duration-300 ${
                    isCameraActive && !faceDescriptor ? 'opacity-100 z-20' : 'opacity-0'
                  }`}
                />

                {isCameraActive && !faceDescriptor && (
                  <div className="absolute inset-0 pointer-events-none z-20 flex items-center justify-center">
                    <div
                      className={`h-56 w-44 rounded-full border-2 border-dashed transition-all duration-300 flex items-center justify-center ${
                        liveFaceDetected
                          ? 'border-emerald-400 bg-emerald-500/10 scale-105 shadow-[0_0_20px_rgba(16,185,129,0.35)]'
                          : 'border-white/30 bg-transparent'
                      }`}
                    >
                      <span className="text-[10px] text-white/70 tracking-widest font-mono">
                        {liveFaceDetected ? 'WAJAH TERFOKUS' : 'POSISIKAN WAJAH'}
                      </span>
                    </div>
                  </div>
                )}

                {faceDescriptor && capturedPhotoUrl && (
                  <div className="absolute inset-0 z-30 h-full w-full animate-in fade-in">
                    <img
                      src={capturedPhotoUrl}
                      alt="Wajah Terdaftar"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/30 pointer-events-none" />

                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                      <Badge className="bg-emerald-600 text-white shadow-md flex items-center gap-1.5 px-3 py-1">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Sampel Wajah Berhasil Diambil
                      </Badge>

                      {confidenceScore && (
                        <Badge variant="outline" className="border-white/30 bg-black/60 text-white backdrop-blur-sm">
                          Skor: {confidenceScore}%
                        </Badge>
                      )}
                    </div>

                    <div className="absolute bottom-3 left-3 right-3 text-white">
                      <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-semibold">
                        <Sparkles className="h-4 w-4" />
                        <span>128-Dimensi Embedding Biometrik Siap Disimpan</span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        Fitur koordinat wajah geometris telah diekstrak menjadi vektor 128 float array.
                      </p>
                    </div>
                  </div>
                )}

                {!isCameraActive && !faceDescriptor && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-6 text-center text-slate-400 bg-slate-950">
                    <div className="mb-3 rounded-full bg-slate-900 p-4 border border-slate-800">
                      {isLoadingCamera ? (
                        <Loader2 className="h-8 w-8 text-blue-400 animate-spin" />
                      ) : (
                        <CameraOff className="h-8 w-8 text-slate-500" />
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-200">
                      {isLoadingCamera ? 'Menghubungkan ke Kamera...' : 'Kamera Belum Aktif'}
                    </p>
                    <p className="mt-1 max-w-xs text-xs text-slate-400">
                      {isLoadingCamera
                        ? 'Harap tunggu, sedang menginisialisasi WebRTC video stream.'
                        : 'Klik tombol di bawah untuk mengaktifkan kamera depan/webcam perangkat Anda.'}
                    </p>
                    {!isLoadingCamera && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={startCamera}
                        disabled={isModelLoading}
                        className="mt-4 border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 hover:text-white"
                      >
                        <Camera className="mr-2 h-4 w-4 text-blue-400" />
                        Buka / Nyalakan Kamera
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Status Kamera:
                </span>

                {faceDescriptor ? (
                  <Badge className="bg-emerald-600 text-white gap-1.5 py-0.5 text-xs shadow-sm">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Wajah Siap Disimpan
                  </Badge>
                ) : isLoadingCamera ? (
                  <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 gap-1.5 py-0.5 text-xs">
                    <Loader2 className="h-3 w-3 animate-spin text-amber-600" />
                    Memuat Kamera...
                  </Badge>
                ) : isCameraActive ? (
                  <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 gap-1.5 py-0.5 text-xs">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    Kamera Aktif - Posisikan Wajah
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="gap-1.5 py-0.5 text-xs bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <CameraOff className="h-3 w-3" />
                    Kamera Mati
                  </Badge>
                )}
              </div>
            </CardContent>

            <CardFooter className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-900/50">
              {faceDescriptor ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleResetCapture}
                  className="w-full sm:w-auto"
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Ambil Ulang Sampel Wajah
                </Button>
              ) : (
                <div className="flex w-full items-center justify-between gap-2">
                  {isCameraActive ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={stopCamera}
                      disabled={isScanning}
                      className="border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                    >
                      <CameraOff className="mr-1.5 h-4 w-4 text-red-500" />
                      Matikan Kamera
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={startCamera}
                      disabled={isModelLoading || isScanning || isLoadingCamera}
                    >
                      {isLoadingCamera ? (
                        <>
                          <Loader2 className="mr-1.5 h-4 w-4 animate-spin text-blue-500" />
                          Menghubungkan...
                        </>
                      ) : (
                        <>
                          <Camera className="mr-1.5 h-4 w-4 text-blue-500" />
                          Buka / Nyalakan Kamera
                        </>
                      )}
                    </Button>
                  )}

                  <Button
                    type="button"
                    onClick={handleCaptureFaceSample}
                    disabled={!isCameraActive || isScanning || isModelLoading}
                    className="bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-500/20"
                  >
                    {isScanning ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Mengekstrak Wajah...
                      </>
                    ) : (
                      <>
                        <Scan className="mr-2 h-4 w-4" />
                        Ambil Sampel Wajah
                      </>
                    )}
                  </Button>
                </div>
              )}
            </CardFooter>
          </Card>
        </div>

        <div className="lg:col-span-6 flex flex-col space-y-4">
          <Card className="border-slate-200/80 shadow-md dark:border-slate-800 dark:bg-slate-900/90">
            <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center space-x-2">
                <div className="rounded-lg bg-indigo-500/10 p-2 text-indigo-600 dark:text-indigo-400">
                  <UserPlus className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">
                    Formulir Profil Pengurus OSIS
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Lengkapi identitas untuk ditautkan dengan vektor biometrik wajah
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <form onSubmit={handleSubmitRegistration}>
              <CardContent className="space-y-4 p-5">
                {formError && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle className="text-xs font-semibold">Registrasi Gagal</AlertTitle>
                    <AlertDescription className="text-xs">{formError}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="reg-nis" className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <IdCard className="h-3.5 w-3.5 text-slate-500" />
                      Nomor Induk Siswa (NIS) <span className="text-red-500">*</span>
                    </span>
                    <span className="text-[11px] font-normal text-slate-500">Unik per siswa</span>
                  </Label>
                  <Input
                    id="reg-nis"
                    type="text"
                    placeholder="Contoh: 202410192"
                    value={nis}
                    onChange={(e) => setNis(e.target.value)}
                    required
                    disabled={isSubmitting}
                    className="h-10 font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-nama" className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-slate-500" />
                    Nama Lengkap <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="reg-nama"
                    type="text"
                    placeholder="Contoh: Muhammad Rayhan Pratama"
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    required
                    disabled={isSubmitting}
                    className="h-10"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-jabatan" className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5 text-slate-500" />
                    Jabatan OSIS <span className="text-red-500">*</span>
                  </Label>
                  <Select
                    id="reg-jabatan"
                    value={jabatan}
                    onChange={(e) => setJabatan(e.target.value)}
                    disabled={isSubmitting}
                    className="h-10"
                  >
                    {JABATAN_OPTIONS.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </Select>
                </div>

                {jabatan === 'Lainnya' && (
                  <div className="space-y-1.5 pl-3 border-l-2 border-indigo-400 animate-in fade-in-50">
                    <Label htmlFor="reg-customJabatan" className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Tuliskan Nama Jabatan Khusus <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="reg-customJabatan"
                      type="text"
                      placeholder="Contoh: Koordinator Perlengkapan & Logistik"
                      value={customJabatan}
                      onChange={(e) => setCustomJabatan(e.target.value)}
                      required={jabatan === 'Lainnya'}
                      disabled={isSubmitting}
                    />
                  </div>
                )}

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Layers className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Vektor Biometrik Wajah
                      </span>
                    </div>

                    {faceDescriptor ? (
                      <Badge className="bg-emerald-600 text-white text-[11px] py-0.5">
                        <CheckCircle2 className="mr-1 h-3 w-3" />
                        128 Dimensi Terlampir
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[11px] text-amber-600 border-amber-300 bg-amber-50 dark:bg-amber-950/40 py-0.5">
                        Wajib Diambil Dulu
                      </Badge>
                    )}
                  </div>

                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {faceDescriptor
                      ? 'Fitur embedding biometrik siap ditransmisikan dan disimpan bersama data profil pengurus.'
                      : 'Lakukan pemindaian wajah di panel sebelah kiri hingga status "Wajah Siap Disimpan".'}
                  </p>
                </div>
              </CardContent>

              <CardFooter className="border-t border-slate-100 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-900/50 flex justify-end">
                <Button
                  type="submit"
                  disabled={!isFormValid || isSubmitting || isModelLoading}
                  className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-md shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Menyimpan Data...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="mr-2 h-4 w-4" />
                      Daftarkan Pengurus
                    </>
                  )}
                </Button>
              </CardFooter>
            </form>
          </Card>
        </div>
      </div>

      <Dialog open={successDialogOpen} onOpenChange={setSuccessDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <DialogTitle className="text-center text-xl font-bold text-slate-900 dark:text-white">
              Pendaftaran Berhasil!
            </DialogTitle>
            <DialogDescription className="text-center text-xs text-slate-500 dark:text-slate-400">
              Data pengurus beserta embedding biometrik wajah 128 dimensi telah tersimpan dalam sistem presensi.
            </DialogDescription>
          </DialogHeader>

          {lastRegisteredUser && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 dark:border-slate-800 dark:bg-slate-800/50 text-sm">
              <div className="flex justify-between border-b border-slate-200/60 pb-1.5 dark:border-slate-700/60">
                <span className="text-xs text-slate-500">Nama Lengkap:</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {lastRegisteredUser.nama}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-200/60 pb-1.5 dark:border-slate-700/60">
                <span className="text-xs text-slate-500">NIS:</span>
                <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                  {lastRegisteredUser.nis}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-200/60 pb-1.5 dark:border-slate-700/60">
                <span className="text-xs text-slate-500">Jabatan OSIS:</span>
                <Badge variant="outline" className="font-normal">
                  {lastRegisteredUser.jabatan}
                </Badge>
              </div>
              <div className="flex justify-between pt-1">
                <span className="text-xs text-slate-500">Biometrik:</span>
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  128-dim Float Array Terdaftar
                </span>
              </div>
            </div>
          )}

          <DialogFooter className="mt-4 sm:justify-center">
            <Button
              type="button"
              onClick={() => {
                setSuccessDialogOpen(false);
                startCamera();
              }}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white"
            >
              <UserPlus className="mr-2 h-4 w-4" />
              Daftarkan Pengurus Lain
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
