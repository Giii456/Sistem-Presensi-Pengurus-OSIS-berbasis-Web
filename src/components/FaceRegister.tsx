'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { getFaceApi, areModelsLoaded } from '@/lib/faceApiUtils';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  Sparkles,
  UserCheck,
  Scan,
  Loader2,
} from 'lucide-react';

export interface FaceRegisterProps {
  onFaceCaptured: (descriptor: number[], previewDataUrl: string) => void;
  onResetSample?: () => void;
  capturedDescriptor?: number[] | null;
  capturedPreview?: string | null;
  disabled?: boolean;
  autoStart?: boolean;
}

export default function FaceRegister({
  onFaceCaptured,
  onResetSample,
  capturedDescriptor = null,
  capturedPreview = null,
  disabled = false,
  autoStart = true,
}: FaceRegisterProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameId = useRef<number | null>(null);

  const [isModelLoading, setIsModelLoading] = useState<boolean>(true);
  const [modelError, setModelError] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isLoadingCamera, setIsLoadingCamera] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [liveFaceDetected, setLiveFaceDetected] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;

    async function initFaceApi() {
      try {
        setIsModelLoading(true);
        setModelError(null);
        await getFaceApi();
        if (isMounted) {
          setIsModelLoading(false);
        }
      } catch (err) {
        console.error('Error saat memuat model AI biometrik:', err);
        if (isMounted) {
          setModelError(
            'Gagal memuat model pengenalan wajah dari /models. Pastikan file model weights sudah tersedia di folder public/models.'
          );
          setIsModelLoading(false);
        }
      }
    }

    initFaceApi();

    return () => {
      isMounted = false;
    };
  }, []);

  const stopCamera = useCallback(() => {
    if (animationFrameId.current) {
      cancelAnimationFrame(animationFrameId.current);
      animationFrameId.current = null;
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
    setCameraError(null);
    setIsLoadingCamera(true);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Browser ini tidak mendukung akses kamera (WebRTC mediaDevices tidak tersedia).');
      setIsLoadingCamera(false);
      return;
    }

    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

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
        console.warn('Fallback ke constraint video sederhana:', constraintErr);
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch (playErr) {
          console.warn('Autoplay error pada video stream:', playErr);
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
            errorMsg = 'Akses kamera ditolak. Harap izinkan akses kamera pada browser Anda.';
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
            errorMsg = 'Spesifikasi resolusi kamera tidak didukung perangkat.';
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
  }, []);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (autoStart && !isModelLoading && !modelError && !capturedDescriptor && !isCameraActive) {
      timer = setTimeout(() => {
        startCamera();
      }, 200);
    }

    return () => {
      clearTimeout(timer);
    };
  }, [autoStart, isModelLoading, modelError, capturedDescriptor, isCameraActive, startCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    let isSubscribed = true;
    let lastDetectionTime = 0;

    const detectLiveFace = async () => {
      if (!isSubscribed) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (
        video &&
        video.readyState >= 2 &&
        !video.paused &&
        !video.ended &&
        areModelsLoaded() &&
        !capturedDescriptor &&
        isCameraActive
      ) {
        const now = Date.now();
        if (now - lastDetectionTime > 200) {
          lastDetectionTime = now;
          try {
            const faceapi = await import('face-api.js');
            const displaySize = {
              width: video.videoWidth || 640,
              height: video.videoHeight || 480,
            };

            if (canvas) {
              faceapi.matchDimensions(canvas, displaySize);
              const detection = await faceapi.detectSingleFace(
                video,
                new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 })
              );

              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);

                if (detection) {
                  setLiveFaceDetected(true);
                  const resized = faceapi.resizeResults(detection, displaySize);
                  const box = resized.box;

                  ctx.lineWidth = 2.5;
                  ctx.strokeStyle = '#10b981';
                  ctx.strokeRect(box.x, box.y, box.width, box.height);

                  const lineLen = Math.min(18, box.width / 4);
                  ctx.lineWidth = 3.5;
                  ctx.strokeStyle = '#34d399';

                  ctx.beginPath();
                  ctx.moveTo(box.x, box.y + lineLen);
                  ctx.lineTo(box.x, box.y);
                  ctx.lineTo(box.x + lineLen, box.y);
                  ctx.stroke();

                  ctx.beginPath();
                  ctx.moveTo(box.x + box.width - lineLen, box.y);
                  ctx.lineTo(box.x + box.width, box.y);
                  ctx.lineTo(box.x + box.width, box.y + lineLen);
                  ctx.stroke();

                  ctx.beginPath();
                  ctx.moveTo(box.x, box.y + box.height - lineLen);
                  ctx.lineTo(box.x, box.y + box.height);
                  ctx.lineTo(box.x + lineLen, box.y + box.height);
                  ctx.stroke();

                  ctx.beginPath();
                  ctx.moveTo(box.x + box.width - lineLen, box.y + box.height);
                  ctx.lineTo(box.x + box.width, box.y + box.height);
                  ctx.lineTo(box.x + box.width, box.y + box.height - lineLen);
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

      if (isSubscribed && isCameraActive && !capturedDescriptor) {
        animationFrameId.current = requestAnimationFrame(detectLiveFace);
      }
    };

    if (isCameraActive && !capturedDescriptor) {
      animationFrameId.current = requestAnimationFrame(detectLiveFace);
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
  }, [isCameraActive, capturedDescriptor]);

  const captureFaceSample = async () => {
    if (!videoRef.current || !isCameraActive) {
      setCameraError('Kamera belum aktif. Klik "Buka / Nyalakan Kamera" terlebih dahulu.');
      return;
    }

    setIsProcessing(true);
    setCameraError(null);

    try {
      const faceapi = await import('face-api.js');
      const video = videoRef.current;

      const allDetections = await faceapi.detectAllFaces(
        video,
        new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 })
      );

      if (!allDetections || allDetections.length === 0 || allDetections.length > 1) {
        setCameraError('Pastikan wajah terlihat jelas dan hanya satu orang di depan kamera!');
        setIsProcessing(false);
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
        setCameraError('Pastikan wajah terlihat jelas dan hanya satu orang di depan kamera!');
        setIsProcessing(false);
        return;
      }

      const rawDescriptor = Array.from(detection.descriptor);

      const captureCanvas = document.createElement('canvas');
      captureCanvas.width = video.videoWidth || 640;
      captureCanvas.height = video.videoHeight || 480;
      const ctx = captureCanvas.getContext('2d');

      let previewUrl = '';
      if (ctx) {
        ctx.translate(captureCanvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, captureCanvas.width, captureCanvas.height);
        previewUrl = captureCanvas.toDataURL('image/jpeg', 0.9);
      }

      stopCamera();

      onFaceCaptured(rawDescriptor, previewUrl);
    } catch (err: unknown) {
      console.error('Gagal mengekstrak fitur wajah:', err);
      setCameraError(
        `Terjadi kendala saat memproses biometrik: ${
          err instanceof Error ? err.message : 'Kesalahan sistem'
        }`
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setCameraError(null);
    if (onResetSample) {
      onResetSample();
    }
    startCamera();
  };

  return (
    <div className="flex flex-col space-y-4">
      {isModelLoading && (
        <Alert className="border-blue-200 bg-blue-50/80 text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300 py-2.5">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600 dark:text-blue-400" />
          <AlertTitle className="text-xs font-semibold">Memuat Model AI Biometrik...</AlertTitle>
          <AlertDescription className="text-xs">
            Menginisialisasi model face-api.js (TinyFaceDetector, Landmarks, &amp; Recognition).
          </AlertDescription>
        </Alert>
      )}

      {modelError && (
        <Alert variant="destructive" className="py-2.5">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle className="text-xs font-semibold">Gagal Memuat Model AI</AlertTitle>
          <AlertDescription className="text-xs">{modelError}</AlertDescription>
        </Alert>
      )}

      {cameraError && (
        <Alert variant="destructive" className="py-2.5 animate-in fade-in">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle className="text-xs font-semibold">Perhatian</AlertTitle>
          <AlertDescription className="text-xs">{cameraError}</AlertDescription>
        </Alert>
      )}

      <div className="relative aspect-[4/3] w-full max-w-xs sm:max-w-sm mx-auto overflow-hidden rounded-2xl border-2 border-slate-300 bg-slate-950 shadow-inner dark:border-slate-800">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`h-full w-full object-cover -scale-x-100 transition-opacity duration-300 ${
            isCameraActive && !capturedDescriptor ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none absolute inset-0'
          }`}
        />

        <canvas
          ref={canvasRef}
          className={`absolute inset-0 h-full w-full -scale-x-100 pointer-events-none transition-opacity duration-300 ${
            isCameraActive && !capturedDescriptor ? 'opacity-100 z-20' : 'opacity-0'
          }`}
        />

        {isCameraActive && !capturedDescriptor && (
          <div className="absolute inset-0 pointer-events-none z-20 flex items-center justify-center">
            <div
              className={`h-44 w-36 rounded-full border-2 border-dashed transition-all duration-300 flex items-center justify-center ${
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

        {capturedDescriptor && capturedPreview && (
          <div className="absolute inset-0 z-30 h-full w-full animate-in fade-in">
            <img
              src={capturedPreview}
              alt="Sampel Wajah Pengurus"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/30 pointer-events-none" />

            <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
              <Badge className="bg-emerald-600 text-white shadow-md flex items-center gap-1.5 px-3 py-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Sampel Wajah Berhasil Diambil
              </Badge>
            </div>

            <div className="absolute bottom-3 left-3 right-3 text-white">
              <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-semibold">
                <Sparkles className="h-4 w-4" />
                <span>128-Dimensi Descriptor Biometrik Siap Disimpan</span>
              </div>
              <p className="text-[11px] text-slate-300 mt-0.5">
                Vektor representasi wajah unik telah diekstrak secara lokal dan siap ditautkan ke profil pengurus.
              </p>
            </div>
          </div>
        )}

        {!isCameraActive && !capturedDescriptor && (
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
                ? 'Sedang meminta izin browser dan menginisialisasi video stream WebRTC.'
                : 'Klik tombol di bawah untuk mengaktifkan webcam laptop atau kamera depan smartphone Anda.'}
            </p>
            {!isLoadingCamera && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={startCamera}
                disabled={isModelLoading || disabled}
                className="mt-4 border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 hover:text-white"
              >
                <Camera className="mr-2 h-4 w-4 text-blue-400" />
                Buka / Nyalakan Kamera
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
          Status Modul Kamera:
        </span>

        {capturedDescriptor ? (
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

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {capturedDescriptor ? (
          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            disabled={disabled || isProcessing}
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
                disabled={disabled || isProcessing}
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
                disabled={disabled || isModelLoading || isProcessing || isLoadingCamera}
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
              onClick={captureFaceSample}
              disabled={disabled || isModelLoading || !isCameraActive || isProcessing}
              className="bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-500/20"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Menganalisis Wajah...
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

        {capturedDescriptor && (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <UserCheck className="h-4 w-4" />
            128-dimensi descriptor biometrik siap disubmit
          </div>
        )}
      </div>
    </div>
  );
}
