<script setup lang="ts">
import {
  PHI_FG_AIRSPEED_KT_EPSILON,
  PHI_FG_LAT_LON_EPSILON,
  PHI_FG_TRUE_HEADING_EPSILON,
} from '@/config/phiFgSubscriptionEpsilons';
import { ensureMaplibreWorker } from '@/map/maplibreWorkerSetup';
import { buildMaplibreStyleFromProfile, initialMapViewFromProfile } from '@/map/buildMaplibreStyleFromProfile';
import { createPhi2MapLayersControl, type Phi2MapLayersControlHandle } from '@/map/phi2MapLayersControl';
import { usePhiAppConfigStore } from '@/stores/phiAppConfigStore';
import { useFlightGearPanelPropertiesStore } from '@openattitude/core';
import type { Feature, LineString } from 'geojson';
import { Map, Marker, type GeoJSONSource } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';

const FG_LAT = '/position/latitude-deg';
const FG_LON = '/position/longitude-deg';
const FG_TRUE_HDG = '/orientation/true-heading-deg';
/** FG “airspeed” knot value from {@code /velocities/airspeed-kt} (used for map readout + trend). */
const FG_AIRSPEED_KT = '/velocities/airspeed-kt';

const props = withDefaults(
  defineProps<{
    /** CSS height of the map container (e.g. {@code 320px}, {@code 40vh}). */
    height?: string;
    /** {@code page}: large surface; {@code widget}: compact dock. */
    variant?: 'page' | 'widget';
  }>(),
  {
    height: undefined,
    variant: 'page',
  },
);

const phiConfig = usePhiAppConfigStore();
const fgProps = useFlightGearPanelPropertiesStore();
const latDeg = fgProps.subscribe(FG_LAT, { e: PHI_FG_LAT_LON_EPSILON });
const lonDeg = fgProps.subscribe(FG_LON, { e: PHI_FG_LAT_LON_EPSILON });
const trueHeadingDeg = fgProps.subscribe(FG_TRUE_HDG, { e: PHI_FG_TRUE_HEADING_EPSILON });
const airspeedKt = fgProps.subscribe(FG_AIRSPEED_KT, { e: PHI_FG_AIRSPEED_KT_EPSILON });

/** Samples for a rolling average of {@code /velocities/airspeed-kt} (kt). */
const TAS_MA_WINDOW_MS = 10_000;
/** How long to keep MA snapshots for slope (kt/s). */
const TAS_MA_HISTORY_MS = 120_000;
/** Minimum time span between MA points used for rate (stability vs responsiveness). */
const TAS_MA_ROC_MIN_DELTA_MS = 8_000;
/** Below this |d(MA)/dt| (kt/s), no trend arrow is shown. */
const TAS_RATE_ARROW_DEADBAND_KT_PER_S = 0.025;

const tasSamples: { t: number; v: number }[] = [];
const tasMaHistory: { t: number; ma: number }[] = [];

function clearTasRateState(): void {
  tasSamples.length = 0;
  tasMaHistory.length = 0;
}

function pruneByTime<T extends { t: number }>(buf: T[], tMin: number): void {
  while (buf.length > 0 && buf[0].t < tMin) buf.shift();
}

function ingestTasSample(tas: number, now: number): void {
  tasSamples.push({ t: now, v: tas });
  pruneByTime(tasSamples, now - TAS_MA_WINDOW_MS);
}

function oneMinuteMovingAverageTas(): number | null {
  const n = tasSamples.length;
  if (n === 0) return null;
  let s = 0;
  for (let i = 0; i < n; i++) s += tasSamples[i].v;
  return s / n;
}

const TAS_MA_SNAPSHOT_MIN_MS = 250;

function recordTasMaSnapshot(ma: number, now: number): void {
  const last = tasMaHistory.length > 0 ? tasMaHistory[tasMaHistory.length - 1] : null;
  if (
    last &&
    now - last.t < TAS_MA_SNAPSHOT_MIN_MS &&
    Math.abs(ma - last.ma) < 0.08
  ) {
    return;
  }
  tasMaHistory.push({ t: now, ma });
  pruneByTime(tasMaHistory, now - TAS_MA_HISTORY_MS);
}

/** Slope of the 1-minute moving average of airspeed (knots per second). */
function tasMaRateKtPerS(): number | null {
  if (tasMaHistory.length < 2) return null;
  const hi = tasMaHistory.length - 1;
  const end = tasMaHistory[hi];
  let lo = hi - 1;
  while (lo >= 0 && end.t - tasMaHistory[lo].t < TAS_MA_ROC_MIN_DELTA_MS) lo--;
  if (lo < 0) return null;
  const start = tasMaHistory[lo];
  const dtS = (end.t - start.t) / 1000;
  if (dtS <= 1e-6) return null;
  return (end.ma - start.ma) / dtS;
}

function tasRateArrowChar(rocKtPerS: number | null): string {
  if (rocKtPerS == null || !Number.isFinite(rocKtPerS)) return '';
  if (rocKtPerS > TAS_RATE_ARROW_DEADBAND_KT_PER_S) return '\u2191';
  if (rocKtPerS < -TAS_RATE_ARROW_DEADBAND_KT_PER_S) return '\u2193';
  return '';
}

const mapModel = computed(() => phiConfig.activeProfile.ui.map);

/** Old Phi used ~2s updates for trail + follow; same cadence for path vertices. */
const FLIGHT_PATH_SAMPLE_MS = 2000;
const FLIGHT_PATH_SOURCE_ID = 'phi2-flight-path';
const FLIGHT_PATH_LAYER_ID = 'phi2-flight-path-line';

const flightPathCoords: [number, number][] = [];
let lastFlightPathSampleMs = 0;

const flightPathMaxPoints = computed(() => {
  const n = mapModel.value?.flightPathMaxPoints;
  if (typeof n === 'number' && Number.isFinite(n)) {
    const i = Math.floor(n);
    if (i >= 2) return Math.min(i, 50_000);
  }
  return 60;
});

/** Own-ship trail overlay; off by default, toggled in the MapLibre “Layers” control. */
const flightPathOverlayVisible = ref(false);
const layersControlHandle = shallowRef<Phi2MapLayersControlHandle | null>(null);

const mapEl = ref<HTMLElement | null>(null);
const mapInstance = shallowRef<Map | null>(null);
const aircraftMarker = shallowRef<Marker | null>(null);

function clearFlightPathState(): void {
  flightPathCoords.length = 0;
  lastFlightPathSampleMs = 0;
  updateFlightPathSource();
}

function flightPathLineFeature(): Feature<LineString> {
  const c = flightPathCoords;
  const coordinates = c.length >= 2 ? c.map((p) => [...p] as [number, number]) : [];
  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'LineString',
      coordinates,
    },
  };
}

function updateFlightPathSource(): void {
  const map = mapInstance.value;
  if (!map?.getSource(FLIGHT_PATH_SOURCE_ID)) return;
  const src = map.getSource(FLIGHT_PATH_SOURCE_ID) as GeoJSONSource;
  src.setData(flightPathLineFeature());
}

function applyFlightPathLayerVisibility(map: Map): void {
  if (!map.getLayer(FLIGHT_PATH_LAYER_ID)) return;
  map.setLayoutProperty(FLIGHT_PATH_LAYER_ID, 'visibility', flightPathOverlayVisible.value ? 'visible' : 'none');
}

function ensureFlightPathLayer(map: Map): void {
  if (map.getSource(FLIGHT_PATH_SOURCE_ID)) {
    updateFlightPathSource();
    applyFlightPathLayerVisibility(map);
    return;
  }
  map.addSource(FLIGHT_PATH_SOURCE_ID, {
    type: 'geojson',
    data: flightPathLineFeature(),
  });
  map.addLayer({
    id: FLIGHT_PATH_LAYER_ID,
    type: 'line',
    source: FLIGHT_PATH_SOURCE_ID,
    layout: {
      visibility: 'none',
      'line-join': 'round',
      'line-cap': 'round',
    },
    paint: {
      'line-color': '#e60039',
      'line-width': 2,
      'line-opacity': 0.92,
    },
  });
  applyFlightPathLayerVisibility(map);
}

function appendFlightPathVertex(lon: number, lat: number, now: number): void {
  if (flightPathCoords.length > 0 && now - lastFlightPathSampleMs < FLIGHT_PATH_SAMPLE_MS) {
    return;
  }
  lastFlightPathSampleMs = now;
  const max = flightPathMaxPoints.value;
  flightPathCoords.push([lon, lat]);
  while (flightPathCoords.length > max) {
    flightPathCoords.shift();
  }
  updateFlightPathSource();
}

/** When true, map center tracks the aircraft until the user pans the map ({@code dragstart}). */
const followAircraft = ref(false);

function onMapUserPanStart(): void {
  followAircraft.value = false;
}

function bindFollowInterruptHandlers(map: Map): void {
  map.on('dragstart', onMapUserPanStart);
}

function unbindFollowInterruptHandlers(map: Map | null): void {
  if (!map) return;
  map.off('dragstart', onMapUserPanStart);
}

function aircraftSvgUrl(): string {
  const base = import.meta.env.BASE_URL;
  return `${base}images/aircraft.svg`;
}

function renderAircraftCap(el: HTMLElement, trueHdg: unknown, tasKt: unknown, tasArrow: string): void {
  const hOk = typeof trueHdg === 'number' && Number.isFinite(trueHdg);
  const tOk = typeof tasKt === 'number' && Number.isFinite(tasKt);
  const hStr = hOk
    ? `${String(Math.round((((trueHdg as number) % 360) + 360) % 360)).padStart(3, '0')}°`
    : '—°';
  const speed = tOk ? `${Math.round(tasKt as number)}KT` : '—KT';
  const roc = tOk && tasArrow ? tasArrow : '';
  el.replaceChildren();
  const prefix = document.createElement('span');
  prefix.textContent = `${hStr}/`;
  const speedEl = document.createElement('span');
  speedEl.className = 'phi2-aircraft-marker__capSpeed';
  speedEl.textContent = speed;
  const rocEl = document.createElement('span');
  rocEl.className = 'phi2-aircraft-marker__capRoc';
  rocEl.textContent = roc;
  el.append(prefix, speedEl, rocEl);
}

function createAircraftMarkerElement(): HTMLDivElement {
  const wrap = document.createElement('div');
  wrap.className = 'phi2-aircraft-marker';
  const rot = document.createElement('div');
  rot.className = 'phi2-aircraft-marker__rot';
  const img = document.createElement('img');
  img.className = 'phi2-aircraft-marker__img';
  img.src = aircraftSvgUrl();
  img.alt = 'Own aircraft';
  img.draggable = false;
  const cap = document.createElement('div');
  cap.className = 'phi2-aircraft-marker__cap';
  cap.setAttribute('aria-hidden', 'true');
  renderAircraftCap(cap, null, null, '');
  rot.appendChild(img);
  wrap.appendChild(rot);
  wrap.appendChild(cap);
  return wrap;
}

function aircraftPositionValid(): boolean {
  const la = latDeg.value;
  const lo = lonDeg.value;
  return typeof la === 'number' && typeof lo === 'number' && Number.isFinite(la) && Number.isFinite(lo);
}

const canUseAircraftPosition = computed(
  () => fgProps.isConnected && fgProps.host.trim() !== '' && aircraftPositionValid(),
);

function applyFollowCenterIfNeeded(): void {
  const map = mapInstance.value;
  if (!followAircraft.value || !map?.loaded()) return;
  if (!canUseAircraftPosition.value) return;
  const lo = lonDeg.value as number;
  const la = latDeg.value as number;
  if (!Number.isFinite(lo) || !Number.isFinite(la)) return;
  map.jumpTo({ center: [lo, la] });
}

function startFollowAircraft(): void {
  followAircraft.value = true;
  applyFollowCenterIfNeeded();
}

function trueHeadingOrZero(): number {
  const h = trueHeadingDeg.value;
  return typeof h === 'number' && Number.isFinite(h) ? h : 0;
}

function syncAircraftMarker(): void {
  const marker = aircraftMarker.value;
  if (!marker) return;
  const el = marker.getElement();
  const connected = fgProps.isConnected;
  const hostSet = fgProps.host.trim() !== '';
  const show = connected && hostSet && aircraftPositionValid();
  if (!show) {
    el.style.visibility = 'hidden';
    if (!connected || !hostSet) {
      clearTasRateState();
      clearFlightPathState();
    }
    return;
  }
  el.style.visibility = 'visible';
  const la = latDeg.value as number;
  const lo = lonDeg.value as number;
  marker.setLngLat([lo, la]);
  const nowPos = Date.now();
  appendFlightPathVertex(lo, la, nowPos);
  const img = el.querySelector('.phi2-aircraft-marker__img');
  if (img instanceof HTMLImageElement) {
    img.style.transform = `rotate(${trueHeadingOrZero()}deg)`;
  }
  const cap = el.querySelector('.phi2-aircraft-marker__cap');
  if (cap instanceof HTMLElement) {
    const now = nowPos;
    const tasV = airspeedKt.value;
    if (typeof tasV === 'number' && Number.isFinite(tasV)) {
      ingestTasSample(tasV, now);
      const ma = oneMinuteMovingAverageTas();
      if (ma != null && Number.isFinite(ma)) {
        recordTasMaSnapshot(ma, now);
      }
    }
    const roc = tasMaRateKtPerS();
    const arrow = tasRateArrowChar(roc);
    renderAircraftCap(cap, trueHeadingDeg.value, tasV, arrow);
  }
  applyFollowCenterIfNeeded();
}

function initialAircraftMarkerLngLat(map: Map): [number, number] {
  if (aircraftPositionValid()) {
    return [lonDeg.value as number, latDeg.value as number];
  }
  const c = map.getCenter();
  return [c.lng, c.lat];
}

function attachAircraftMarker(map: Map): void {
  aircraftMarker.value?.remove();
  const marker = new Marker({ element: createAircraftMarkerElement(), anchor: 'center' });
  marker.setLngLat(initialAircraftMarkerLngLat(map));
  marker.addTo(map);
  aircraftMarker.value = marker;
  syncAircraftMarker();
}

const containerStyle = computed(() => {
  const defaultH = props.variant === 'widget' ? '220px' : 'min(62vh, 560px)';
  const height = props.height ?? defaultH;
  const pageFill = props.variant === 'page' && props.height === '100%';
  return {
    height,
    minHeight: props.variant === 'widget' ? '180px' : pageFill ? '0' : '280px',
  };
});

function applyViewFromProfile(): void {
  const m = mapModel.value;
  const v = initialMapViewFromProfile(m);
  const inst = mapInstance.value;
  if (!inst) return;
  inst.setCenter(v.center);
  inst.setZoom(v.zoom);
  if (v.minZoom != null) inst.setMinZoom(v.minZoom);
  if (v.maxZoom != null) inst.setMaxZoom(v.maxZoom);
}

function rebuildStyle(): void {
  const inst = mapInstance.value;
  if (!inst) return;
  followAircraft.value = false;
  try {
    inst.setStyle(buildMaplibreStyleFromProfile(mapModel.value), { diff: false });
    applyViewFromProfile();
    inst.once('style.load', () => {
      if (mapInstance.value !== inst) return;
      ensureFlightPathLayer(inst);
      layersControlHandle.value?.syncFromState();
    });
  } catch (e) {
    console.warn('[phi2-map] setStyle failed', e);
  }
}

function createMap(): void {
  if (!mapEl.value) return;
  ensureMaplibreWorker();
  const m = mapModel.value;
  const v = initialMapViewFromProfile(m);
  const map = new Map({
    container: mapEl.value,
    style: buildMaplibreStyleFromProfile(m),
    center: v.center,
    zoom: v.zoom,
    minZoom: v.minZoom,
    maxZoom: v.maxZoom,
    attributionControl: {},
  });
  mapInstance.value = map;
  bindFollowInterruptHandlers(map);

  const layers = createPhi2MapLayersControl({
    flightPathLayerId: FLIGHT_PATH_LAYER_ID,
    isFlightPathVisible: () => flightPathOverlayVisible.value,
    setFlightPathVisible: (v) => {
      flightPathOverlayVisible.value = v;
    },
  });
  layersControlHandle.value = layers;
  map.addControl(layers.control);

  const onStyleReady = (): void => {
    if (mapInstance.value !== map) return;
    ensureFlightPathLayer(map);
    layersControlHandle.value?.syncFromState();
    attachAircraftMarker(map);
  };
  if (map.loaded()) {
    onStyleReady();
  } else {
    map.once('load', onStyleReady);
  }
}

function destroyMap(): void {
  followAircraft.value = false;
  clearTasRateState();
  clearFlightPathState();
  unbindFollowInterruptHandlers(mapInstance.value);
  aircraftMarker.value?.remove();
  aircraftMarker.value = null;
  mapInstance.value?.remove();
  mapInstance.value = null;
  layersControlHandle.value = null;
}

let mapResizeObserver: ResizeObserver | null = null;

function teardownMapResizeObserver(): void {
  mapResizeObserver?.disconnect();
  mapResizeObserver = null;
}

onMounted(() => {
  void nextTick(() => {
    createMap();
    const el = mapEl.value;
    if (el && typeof ResizeObserver !== 'undefined') {
      mapResizeObserver = new ResizeObserver(() => {
        mapInstance.value?.resize();
      });
      mapResizeObserver.observe(el);
    }
  });
});

onUnmounted(() => {
  teardownMapResizeObserver();
  destroyMap();
});

watch(
  () => phiConfig.activeProfile.id,
  () => {
    destroyMap();
    void nextTick(() => createMap());
  },
);

watch(
  mapModel,
  () => {
    if (!mapInstance.value) return;
    rebuildStyle();
  },
  { deep: true },
);

watch(flightPathMaxPoints, (max) => {
  while (flightPathCoords.length > max) {
    flightPathCoords.shift();
  }
  updateFlightPathSource();
});

watch(flightPathOverlayVisible, () => {
  layersControlHandle.value?.syncFromState();
});

watch(
  () =>
    [
      latDeg.value,
      lonDeg.value,
      trueHeadingDeg.value,
      airspeedKt.value,
      fgProps.isConnected,
      fgProps.host,
    ] as const,
  () => {
    syncAircraftMarker();
  },
);
</script>

<template>
  <div
    class="phi-map-shell rounded border border-secondary overflow-hidden shadow-sm position-relative d-flex flex-column"
    :class="{ 'phi-map-shell--widget': variant === 'widget' }"
    :style="containerStyle"
  >
    <div ref="mapEl" class="phi-map-canvas flex-grow-1 min-h-0 w-100" role="presentation" />
    <div class="phi-map-shell__toolbar position-absolute top-0 end-0 p-2 d-flex flex-column align-items-end gap-1">
      <button
        type="button"
        class="btn shadow-sm"
        :class="[
          variant === 'widget' ? 'btn-sm' : '',
          followAircraft ? 'btn-primary' : 'btn-light border',
        ]"
        :disabled="!fgProps.isConnected || fgProps.host.trim() === ''"
        :aria-pressed="followAircraft"
        :title="
          followAircraft
            ? 'Following aircraft (pan the map to stop)'
            : 'Center map on aircraft and keep it centered while you fly'
        "
        @click="startFollowAircraft"
      >
        <i class="bi bi-crosshair" aria-hidden="true" />
        <span class="ms-1 d-none d-sm-inline">Center</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.phi-map-canvas :deep(.maplibregl-canvas) {
  outline: none;
}

.phi-map-shell__toolbar {
  z-index: 2;
  pointer-events: none;
}

.phi-map-shell__toolbar > .btn {
  pointer-events: auto;
}
</style>

<style>
.phi2-aircraft-marker {
  position: relative;
  width: 48px;
  height: 48px;
  pointer-events: none;
}

.phi2-aircraft-marker__rot {
  width: 48px;
  height: 48px;
}

.phi2-aircraft-marker__img {
  display: block;
  width: 100%;
  height: 100%;
  transform-origin: 50% 50%;
  filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.35));
}

.phi2-aircraft-marker__cap {
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  margin-top: 2px;
  padding: 1px 4px;
  border-radius: 3px;
  border: 1px solid rgb(0 0 0 / 0.2);
  background: rgb(40 40 40 / 0.55);
  color: #fff;
  font-size: 10px;
  font-weight: 600;
  line-height: 1.15;
  white-space: nowrap;
  text-shadow: 0 1px 0 #000;
  font-variant-numeric: tabular-nums;
  display: inline-flex;
  align-items: baseline;
  flex-wrap: nowrap;
  gap: 0.12em;
}

.phi2-aircraft-marker__capRoc {
  font-size: 0.82em;
  line-height: 1;
  font-weight: 700;
  opacity: 0.95;
}

.phi2-map-layers-root {
  position: relative;
}

.phi2-map-layers-toggle {
  display: flex;
  align-items: center;
  justify-content: center;
}

.phi2-map-layers-panel {
  position: absolute;
  left: 0;
  top: calc(100% + 4px);
  z-index: 3;
  min-width: 10.5rem;
  padding: 0.45rem 0.65rem;
  font-size: 12px;
  line-height: 1.35;
  color: #212529;
  background: #fff;
  border: 1px solid rgb(0 0 0 / 0.12);
  border-radius: 4px;
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.12);
}

html[data-bs-theme='dark'] .phi2-map-layers-panel {
  color: var(--bs-body-color, #e9ecef);
  background: var(--bs-body-bg, #1a1d23);
  border-color: var(--bs-border-color-translucent, rgb(255 255 255 / 0.12));
  box-shadow: 0 2px 10px rgb(0 0 0 / 0.45);
}

.phi2-map-layers-row {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin: 0;
  cursor: pointer;
  user-select: none;
}

.phi2-map-layers-row input {
  flex-shrink: 0;
}
</style>
