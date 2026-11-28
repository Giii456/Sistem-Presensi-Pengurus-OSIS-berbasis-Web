
let modelsLoaded = false;
let modelsLoadingPromise: Promise<void> | null = null;

export async function loadFaceApiModels(modelsPath = '/models'): Promise<void> {
  if (typeof window === 'undefined') return;

  if (modelsLoaded) {
    return;
  }

  if (modelsLoadingPromise) {
    return modelsLoadingPromise;
  }

  modelsLoadingPromise = (async () => {
    const faceapi = await import('face-api.js');

    try {
      await Promise.all([
        faceapi.nets.faceLandmark68Net.loadFromUri(modelsPath),
        faceapi.nets.faceRecognitionNet.loadFromUri(modelsPath),
      ]);

      try {
        await faceapi.nets.ssdMobilenetv1.loadFromUri(modelsPath);
      } catch (err) {
        console.warn('ssdMobilenetv1 gagal dimuat, akan mengandalkan tinyFaceDetector:', err);
      }

      try {
        await faceapi.nets.tinyFaceDetector.loadFromUri(modelsPath);
      } catch (err) {
        console.warn('tinyFaceDetector gagal dimuat:', err);
      }

      modelsLoaded = true;
      console.log('Face-api.js models loaded successfully from', modelsPath);
    } catch (error) {
      console.error('Failed to load face-api.js models from', modelsPath, error);
      modelsLoadingPromise = null;
      throw error;
    }
  })();

  return modelsLoadingPromise;
}

export function areModelsLoaded(): boolean {
  return modelsLoaded;
}

export async function getFaceApi() {
  if (typeof window === 'undefined') return null;
  const faceapi = await import('face-api.js');
  await loadFaceApiModels();
  return faceapi;
}

export function formatDescriptor(descriptor: number[] | Float32Array): Float32Array {
  if (descriptor instanceof Float32Array) {
    return descriptor;
  }
  return new Float32Array(descriptor);
}
