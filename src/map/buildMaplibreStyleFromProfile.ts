import type { PhiAppProfileMap } from '@/config/phiMapProfileTypes';
import type { LayerSpecification, SourceSpecification, StyleSpecification } from 'maplibre-gl';

const DEFAULT_GLYPHS = 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf';

/** Built-in OSM raster (XYZ); profile may replace or extend. */
function baselineOsmStyle(glyphs: string): StyleSpecification {
  const osmSource: SourceSpecification = {
    type: 'raster',
    tiles: [
      'https://a.tile.openstreetmap.org/{z}/{x}/{y}.png',
      'https://b.tile.openstreetmap.org/{z}/{x}/{y}.png',
      'https://c.tile.openstreetmap.org/{z}/{x}/{y}.png',
    ],
    tileSize: 256,
    attribution: '© OpenStreetMap contributors',
    maxzoom: 19,
  };

  const layers: LayerSpecification[] = [
    {
      id: 'phi2-map-bg',
      type: 'background',
      paint: { 'background-color': '#e8eaed' },
    },
    {
      id: 'phi2-map-osm',
      type: 'raster',
      source: 'phi2-osm',
      minzoom: 0,
      maxzoom: 22,
    },
  ];

  return {
    version: 8,
    glyphs,
    sources: { 'phi2-osm': osmSource },
    layers,
  };
}

/**
 * Build a MapLibre {@link StyleSpecification} from the active profile’s {@code ui.map}.
 * Profile {@link PhiAppProfileMap.sources} / {@link PhiAppProfileMap.layers} follow MapLibre style JSON
 * so vector tile sources and layers can be added without shipping new Phi² code.
 */
export function buildMaplibreStyleFromProfile(map: PhiAppProfileMap | undefined): StyleSpecification {
  const glyphs = map?.glyphs?.trim() || DEFAULT_GLYPHS;

  const baseline = baselineOsmStyle(glyphs);

  if (map?.replaceBasemapLayers && map.sources && Object.keys(map.sources).length > 0) {
    const sources = { ...map.sources } as StyleSpecification['sources'];
    const layers = (map.layers ?? []) as StyleSpecification['layers'];
    return {
      version: 8,
      glyphs,
      sources,
      layers,
    };
  }

  const mergedSources: StyleSpecification['sources'] = {
    ...(baseline.sources as Record<string, SourceSpecification>),
    ...((map?.sources ?? {}) as Record<string, SourceSpecification>),
  };

  const extraLayers = (map?.layers ?? []) as LayerSpecification[];

  return {
    version: 8,
    glyphs,
    sources: mergedSources,
    layers: [...(baseline.layers as LayerSpecification[]), ...extraLayers],
  };
}

export function initialMapViewFromProfile(map: PhiAppProfileMap | undefined): {
  center: [number, number];
  zoom: number;
  minZoom?: number;
  maxZoom?: number;
} {
  return {
    center: map?.center ?? [8.5, 47.3],
    zoom: map?.zoom ?? 2,
    minZoom: map?.minZoom,
    maxZoom: map?.maxZoom,
  };
}
