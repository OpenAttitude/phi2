/**
 * Profile-driven MapLibre configuration (no code deploy for new layers/sources).
 * Shapes follow MapLibre style JSON where possible; see {@code buildMaplibreStyleFromProfile} in {@code src/map/}.
 */

/** MapLibre source object (subset; extra keys allowed for future tilejson etc.). */
export type PhiMapSourceDefinition = Record<string, unknown> & {
  type: string;
};

/** MapLibre layer object (subset; must include {@code id} and {@code type}). */
export type PhiMapLayerDefinition = Record<string, unknown> & {
  id: string;
  type: string;
};

/**
 * Optional per-profile map. Stored under {@code PhiAppProfileUi.map}.
 *
 * - By default Phi² uses a built-in OSM raster basemap.
 * - Set {@link sources} / {@link layers} to append MapLibre-compatible sources and layer specs.
 * - Set {@link replaceBasemapLayers} to supply a full layer stack (you must include all needed sources).
 * - Vector tiles: add a {@code vector} source and layers with {@code source-layer} as in MapLibre docs.
 */
export type PhiAppProfileMap = {
  center?: [number, number];
  zoom?: number;
  minZoom?: number;
  maxZoom?: number;
  /** MapLibre {@code glyphs} URL template (required for {@code symbol} layers). */
  glyphs?: string;
  /** Extra sources merged with the basemap unless {@link replaceBasemapLayers}. */
  sources?: Record<string, PhiMapSourceDefinition>;
  /** Extra layers appended after the basemap, or sole layers when {@link replaceBasemapLayers}. */
  layers?: PhiMapLayerDefinition[];
  /**
   * When true, built-in OSM raster is omitted; only {@link sources} and {@link layers} are used.
   * Use when you define your own background / satellite / vector stack in the profile JSON.
   */
  replaceBasemapLayers?: boolean;
  /**
   * Maximum number of position samples kept for the own-ship flight path (red line), like old Phi’s trail.
   * The trail is recorded whenever position is valid; visibility is off by default and toggled in the map Layers
   * control (top-left). New samples are added on a fixed interval (~2s); oldest points are
   * dropped when over this cap. Integer ≥ 2; default {@code 60} when omitted.
   */
  flightPathMaxPoints?: number;
};
