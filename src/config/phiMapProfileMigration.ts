import type { PhiAppProfileMap, PhiMapLayerDefinition, PhiMapSourceDefinition } from '@/config/phiMapProfileTypes';

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isLngLatPair(v: unknown): v is [number, number] {
  return (
    Array.isArray(v) &&
    v.length === 2 &&
    typeof v[0] === 'number' &&
    typeof v[1] === 'number' &&
    Number.isFinite(v[0]) &&
    Number.isFinite(v[1])
  );
}

/**
 * Normalise {@code ui.map} from storage or import JSON.
 */
export function migrateMapConfig(raw: unknown): PhiAppProfileMap | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (!isRecord(raw)) return undefined;

  const out: PhiAppProfileMap = {};

  if (isLngLatPair(raw.center)) {
    out.center = [raw.center[0], raw.center[1]];
  }
  if (typeof raw.zoom === 'number' && Number.isFinite(raw.zoom)) out.zoom = raw.zoom;
  if (typeof raw.minZoom === 'number' && Number.isFinite(raw.minZoom)) out.minZoom = raw.minZoom;
  if (typeof raw.maxZoom === 'number' && Number.isFinite(raw.maxZoom)) out.maxZoom = raw.maxZoom;
  if (typeof raw.glyphs === 'string' && raw.glyphs.trim()) out.glyphs = raw.glyphs.trim();
  if (typeof raw.replaceBasemapLayers === 'boolean') out.replaceBasemapLayers = raw.replaceBasemapLayers;

  if (typeof raw.flightPathMaxPoints === 'number' && Number.isFinite(raw.flightPathMaxPoints)) {
    const n = Math.floor(raw.flightPathMaxPoints);
    if (n >= 2) out.flightPathMaxPoints = Math.min(n, 50_000);
  }

  if (isRecord(raw.sources)) {
    const sources: Record<string, PhiMapSourceDefinition> = {};
    for (const [id, spec] of Object.entries(raw.sources)) {
      if (!id.trim() || !isRecord(spec) || typeof spec.type !== 'string') continue;
      sources[id] = spec as PhiMapSourceDefinition;
    }
    if (Object.keys(sources).length) out.sources = sources;
  }

  if (Array.isArray(raw.layers)) {
    const layers: PhiMapLayerDefinition[] = [];
    for (const layer of raw.layers) {
      if (!isRecord(layer) || typeof layer.id !== 'string' || typeof layer.type !== 'string') continue;
      layers.push(layer as PhiMapLayerDefinition);
    }
    if (layers.length) out.layers = layers;
  }

  return Object.keys(out).length ? out : undefined;
}
