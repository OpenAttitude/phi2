import { setWorkerUrl } from 'maplibre-gl';
import maplibreglWorkerUrl from 'maplibre-gl/dist/maplibre-gl-csp-worker.js?url';

let configured = false;

/** Call once before constructing any {@link maplibregl.Map} (Vite-friendly worker URL). */
export function ensureMaplibreWorker(): void {
  if (configured) return;
  setWorkerUrl(maplibreglWorkerUrl);
  configured = true;
}
