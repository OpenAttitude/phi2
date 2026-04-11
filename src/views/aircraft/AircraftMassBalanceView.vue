<script setup lang="ts">
import {
  fetchMassBalanceCgLimits,
  fetchMassBalanceFuel,
  fetchMassBalancePayload,
  payloadPostPath,
  postFgJsonChildValue,
  tankPostPath,
  type MbCgLimitPoint,
  type MbFuelTank,
  type MbPayloadStation,
} from '@/api/simMassBalance';
import { useFlightGearPanelPropertiesStore } from '@openattitude/core';
import { useDebounceFn } from '@vueuse/core';
import { computed, ref, watch } from 'vue';

/** Same PropertyListener aliases as old Phi {@code main.js} (JSBSim). */
const FG_WEIGHT = '/fdm/jsbsim/inertia/weight-lbs';
const FG_CG_X = '/fdm/jsbsim/inertia/cg-x-in';

const fgStore = useFlightGearPanelPropertiesStore();
const host = computed(() => fgStore.host.trim());

const totalWeight = fgStore.subscribe(FG_WEIGHT, { type: 'double', e: 0 });
const totalCg = fgStore.subscribe(FG_CG_X, { type: 'double', e: 0 });

const tanks = ref<MbFuelTank[]>([]);
const loads = ref<MbPayloadStation[]>([]);
const cgLimits = ref<MbCgLimitPoint[]>([]);

const visibleTanks = computed(() => tanks.value.filter((t) => !t.hidden));

const loadError = ref('');
const loading = ref(false);

/** Total SVG size; plot is inset for axis labels. */
const chartW = 440;
const chartH = 320;
const MARGIN_L = 58;
const MARGIN_R = 14;
const MARGIN_T = 14;
const MARGIN_B = 36;

const innerW = chartW - MARGIN_L - MARGIN_R;
const innerH = chartH - MARGIN_T - MARGIN_B;

const CLIP_ID = 'phi-mb-plot-clip';

/** “Nice” tick step (Wilkinson-style) for ~{@code maxTicks} divisions. */
function niceTickStep(span: number, maxTicks: number): number {
  const raw = span / Math.max(1, maxTicks - 1);
  if (!Number.isFinite(raw) || raw === 0) return 1;
  const pow10 = 10 ** Math.floor(Math.log10(raw));
  const err = raw / pow10;
  let f = 10;
  if (err < Math.SQRT2) f = 1;
  else if (err < Math.sqrt(5)) f = 2;
  else if (err < Math.sqrt(10)) f = 5;
  return f * pow10;
}

/** Tick values from {@code lo}..{@code hi} inclusive with nice spacing. */
function niceTicks(lo: number, hi: number, maxTicks: number): number[] {
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return [0, 1];
  if (hi < lo) [lo, hi] = [hi, lo];
  if (lo === hi) {
    lo -= 1;
    hi += 1;
  }
  const step = niceTickStep(hi - lo, maxTicks);
  const start = Math.floor(lo / step) * step;
  const end = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  const maxIter = 60;
  for (let i = 0; i < maxIter; i++) {
    const v = start + i * step;
    if (v > end + Math.abs(step) * 1e-9) break;
    ticks.push(Number.parseFloat(v.toPrecision(14)));
  }
  if (ticks.length === 0) ticks.push(lo, hi);
  return ticks;
}

function formatAxisLabel(v: number, step: number): string {
  const s = Math.abs(step);
  if (s >= 100) return Math.round(v).toLocaleString(undefined, { maximumFractionDigits: 0 });
  if (s >= 10) return Math.round(v).toString();
  if (s >= 1) return Math.round(v).toString();
  if (s >= 0.1) return v.toFixed(1);
  if (s >= 0.01) return v.toFixed(2);
  if (s >= 0.001) return v.toFixed(3);
  return v.toPrecision(3);
}

async function loadStatic(): Promise<void> {
  loadError.value = '';
  if (!host.value) {
    tanks.value = [];
    loads.value = [];
    cgLimits.value = [];
    return;
  }
  loading.value = true;
  try {
    const [f, p, c] = await Promise.all([
      fetchMassBalanceFuel(host.value),
      fetchMassBalancePayload(host.value),
      fetchMassBalanceCgLimits(host.value),
    ]);
    tanks.value = f;
    loads.value = p;
    cgLimits.value = c;
  } catch (e) {
    loadError.value = e instanceof Error ? e.message : String(e);
    tanks.value = [];
    loads.value = [];
    cgLimits.value = [];
  } finally {
    loading.value = false;
  }
}

watch(host, () => {
  void loadStatic();
});

void loadStatic();

function tankMassLb(t: MbFuelTank): number {
  return t.levelGal * t.densityPpg;
}

function tankMomentInLb(t: MbFuelTank): number {
  return tankMassLb(t) * t.armIn;
}

function payloadMomentInLb(l: MbPayloadStation): number {
  return l.massLb * l.armIn;
}

/** CG vs mass traces — same construction as old Phi {@code MassBalance.js} {@code currentCG.subscribe}. */
const traces = computed(() => {
  const fuelPts: [number, number][] = [];
  const payloadPts: [number, number][] = [];
  const cgv = Number(totalCg.value ?? 0);
  const wv = Number(totalWeight.value ?? 0);
  if (!Number.isFinite(cgv) || !Number.isFinite(wv) || wv <= 0) {
    return { fuel: fuelPts, payload: payloadPts, cg: null as [number, number] | null };
  }
  let p: [number, number] = [cgv, wv];
  let moment = p[0] * p[1];
  let mass = p[1];
  fuelPts.push([...p]);
  for (const tank of tanks.value) {
    const m = tank.levelGal * tank.densityPpg;
    moment -= m * tank.armIn;
    mass -= m;
    if (mass <= 0 || !Number.isFinite(moment / mass)) break;
    p = [moment / mass, mass];
    fuelPts.push([...p]);
  }
  payloadPts.push([...p]);
  for (const load of loads.value) {
    const m = load.massLb;
    moment -= m * load.armIn;
    mass -= m;
    if (mass <= 0 || !Number.isFinite(moment / mass)) break;
    p = [moment / mass, mass];
    payloadPts.push([...p]);
  }
  return { fuel: fuelPts, payload: payloadPts, cg: [cgv, wv] as [number, number] };
});

/** Padded data extents (before nice axis snapping). */
const dataExtents = computed(() => {
  let xMin = Number.POSITIVE_INFINITY;
  let xMax = Number.NEGATIVE_INFINITY;
  let yMin = Number.POSITIVE_INFINITY;
  let yMax = Number.NEGATIVE_INFINITY;
  function extend(x: number, y: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    xMin = Math.min(xMin, x);
    xMax = Math.max(xMax, x);
    yMin = Math.min(yMin, y);
    yMax = Math.max(yMax, y);
  }
  for (const e of cgLimits.value) {
    extend(e.position, e.mass);
  }
  for (const [x, y] of traces.value.fuel) extend(x, y);
  for (const [x, y] of traces.value.payload) extend(x, y);
  if (traces.value.cg) extend(traces.value.cg[0], traces.value.cg[1]);
  if (!Number.isFinite(xMin)) {
    xMin = 0;
    xMax = 1;
    yMin = 0;
    yMax = 1;
  } else {
    const padX = Math.max((xMax - xMin) * 0.06, 0.5);
    const padY = Math.max((yMax - yMin) * 0.06, 50);
    xMin -= padX;
    xMax += padX;
    yMin -= padY;
    yMax += padY;
  }
  return { xMin, xMax, yMin, yMax };
});

/** Nice axis domain + tick lists for scales. */
const axisScale = computed(() => {
  const d = dataExtents.value;
  const xTicks = niceTicks(d.xMin, d.xMax, 7);
  const yTicks = niceTicks(d.yMin, d.yMax, 6);
  const xMin = xTicks[0]!;
  const xMax = xTicks[xTicks.length - 1]!;
  const yMin = yTicks[0]!;
  const yMax = yTicks[yTicks.length - 1]!;
  const xStep = xTicks.length >= 2 ? xTicks[1]! - xTicks[0]! : niceTickStep(xMax - xMin, 7);
  const yStep = yTicks.length >= 2 ? yTicks[1]! - yTicks[0]! : niceTickStep(yMax - yMin, 6);
  return { xMin, xMax, yMin, yMax, xTicks, yTicks, xStep, yStep };
});

function project(x: number, y: number): { x: number; y: number } {
  const a = axisScale.value;
  const xr = a.xMax - a.xMin || 1;
  const yr = a.yMax - a.yMin || 1;
  return {
    x: MARGIN_L + ((x - a.xMin) / xr) * innerW,
    y: MARGIN_T + innerH - ((y - a.yMin) / yr) * innerH,
  };
}

const xAxisTicksSvg = computed(() => {
  const a = axisScale.value;
  const baseline = MARGIN_T + innerH;
  return a.xTicks.map((xv) => {
    const p = project(xv, a.yMin);
    return {
      value: xv,
      label: formatAxisLabel(xv, a.xStep),
      x: p.x,
      tickY0: baseline,
      tickY1: baseline + 5,
      labelY: baseline + 18,
    };
  });
});

const yAxisTicksSvg = computed(() => {
  const a = axisScale.value;
  return a.yTicks.map((yv) => {
    const p = project(a.xMin, yv);
    return {
      value: yv,
      label: formatAxisLabel(yv, a.yStep),
      y: p.y,
      tickX0: MARGIN_L - 5,
      tickX1: MARGIN_L,
      labelX: MARGIN_L - 8,
    };
  });
});

const xGridLines = computed(() => {
  const a = axisScale.value;
  const y0 = MARGIN_T;
  const y1 = MARGIN_T + innerH;
  return a.xTicks.map((xv) => {
    const p = project(xv, a.yMin);
    return { x1: p.x, y1: y0, x2: p.x, y2: y1 };
  });
});

const yGridLines = computed(() => {
  const a = axisScale.value;
  const x0 = MARGIN_L;
  const x1 = MARGIN_L + innerW;
  return a.yTicks.map((yv) => {
    const p = project(a.xMin, yv);
    return { x1: x0, y1: p.y, x2: x1, y2: p.y };
  });
});

const envelopePointsAttr = computed(() => {
  if (!cgLimits.value.length) return '';
  const pts = cgLimits.value.map((e) => project(e.position, e.mass));
  if (pts.length) pts.push(pts[0]);
  return pts.map((p) => `${p.x},${p.y}`).join(' ');
});

function polylineAttr(pts: [number, number][]): string {
  if (!pts.length) return '';
  return pts.map(([x, y]) => {
    const p = project(x, y);
    return `${p.x},${p.y}`;
  }).join(' ');
}

const fuelPolyAttr = computed(() => polylineAttr(traces.value.fuel));
const payloadPolyAttr = computed(() => polylineAttr(traces.value.payload));

const cgDot = computed(() => {
  const c = traces.value.cg;
  if (!c) return null;
  return project(c[0], c[1]);
});

const debouncedTank = useDebounceFn(async (index: number, level: number) => {
  if (!host.value) return;
  await postFgJsonChildValue(host.value, tankPostPath(index), 'level-gal_us', level);
}, 280);

const debouncedPayload = useDebounceFn(async (index: number, mass: number) => {
  if (!host.value) return;
  await postFgJsonChildValue(host.value, payloadPostPath(index), 'weight-lb', mass);
}, 280);

function onTankLevelInput(t: MbFuelTank, level: number): void {
  const i = tanks.value.findIndex((x) => x.index === t.index);
  if (i < 0) return;
  tanks.value[i] = { ...tanks.value[i], levelGal: level };
  void debouncedTank(t.index, level);
}

function onPayloadMassInput(l: MbPayloadStation, mass: number): void {
  const i = loads.value.findIndex((x) => x.index === l.index);
  if (i < 0) return;
  loads.value[i] = { ...loads.value[i], massLb: mass };
  void debouncedPayload(l.index, mass);
}
</script>

<template>
  <div class="aircraft-mass-balance text-body">
    <p class="text-secondary small mb-3">
      Fuel, payload, and CG limits come from the same HTTP JSON paths as old Phi. Live total weight and CG use the
      same JSBSim PropertyListener paths as stock Phi (<code class="text-info">{{ FG_WEIGHT }}</code>,
      <code class="text-info">{{ FG_CG_X }}</code>). YASim / other FDMs may not populate those nodes.
    </p>

    <p v-if="!host" class="text-secondary">Set a FlightGear host to use mass &amp; balance.</p>

    <template v-else>
      <div class="d-flex flex-wrap align-items-center gap-2 mb-3">
        <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="loading" @click="loadStatic">
          <span v-if="loading" class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true" />
          Refresh tables
        </button>
      </div>
      <div v-if="loadError" class="alert alert-warning" role="status">{{ loadError }}</div>

      <div class="row g-4">
        <div class="col-lg-6">
          <div class="card border shadow-sm mb-4">
            <div class="card-header fw-semibold">Fuel tanks</div>
            <div class="card-body p-0 table-responsive">
              <table class="table table-sm align-middle mb-0">
                <thead class="table-light">
                  <tr>
                    <th>Name</th>
                    <th style="min-width: 10rem">Level</th>
                    <th class="text-end">GAL</th>
                    <th class="text-end">IN-LB</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="t in visibleTanks" :key="'tank-' + t.index">
                    <td>{{ t.name }}</td>
                    <td>
                      <input
                        type="range"
                        class="form-range"
                        :min="0"
                        :max="Math.max(t.capacityGal, 0.01)"
                        step="0.1"
                        :value="t.levelGal"
                        @input="onTankLevelInput(t, Number(($event.target as HTMLInputElement).value))"
                      />
                    </td>
                    <td class="text-end font-monospace">{{ t.levelGal.toFixed(0) }}</td>
                    <td class="text-end font-monospace">{{ tankMomentInLb(t).toFixed(0) }}</td>
                  </tr>
                  <tr v-if="!loading && tanks.length > 0 && visibleTanks.length === 0">
                    <td colspan="4" class="text-secondary small px-3 py-2">No visible fuel tanks.</td>
                  </tr>
                  <tr v-if="!loading && tanks.length === 0">
                    <td colspan="4" class="text-secondary small px-3 py-2">No fuel tanks in tree.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="card border shadow-sm">
            <div class="card-header fw-semibold">Payload</div>
            <div class="card-body p-0 table-responsive">
              <table class="table table-sm align-middle mb-0">
                <thead class="table-light">
                  <tr>
                    <th>Name</th>
                    <th style="min-width: 10rem">Load</th>
                    <th class="text-end">LBS</th>
                    <th class="text-end">IN-LB</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="l in loads" :key="'load-' + l.index">
                    <td>{{ l.name }}</td>
                    <td>
                      <input
                        type="range"
                        class="form-range"
                        :min="l.minLb"
                        :max="Math.max(l.maxLb, l.minLb + 1)"
                        step="1"
                        :value="l.massLb"
                        @input="onPayloadMassInput(l, Number(($event.target as HTMLInputElement).value))"
                      />
                    </td>
                    <td class="text-end font-monospace">{{ l.massLb.toFixed(0) }}</td>
                    <td class="text-end font-monospace">{{ payloadMomentInLb(l).toFixed(0) }}</td>
                  </tr>
                  <tr v-if="!loading && loads.length === 0">
                    <td colspan="4" class="text-secondary small px-3 py-2">No payload stations.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="col-lg-6">
          <div class="card border shadow-sm">
            <div class="card-header fw-semibold">Envelope (CG @in vs mass lb)</div>
            <div class="card-body">
              <div class="d-flex flex-wrap gap-3 small text-secondary mb-2">
                <span><span class="text-warning fw-semibold">■</span> Envelope</span>
                <span><span class="text-success fw-semibold">■</span> Fuel offload</span>
                <span><span class="text-primary fw-semibold">■</span> Payload offload</span>
                <span><span class="text-danger fw-semibold">●</span> CG</span>
              </div>
              <svg
                class="phi-mb-chart border rounded bg-body-secondary text-body-secondary"
                :viewBox="`0 0 ${chartW} ${chartH}`"
                :width="chartW"
                :height="chartH"
                role="img"
                aria-label="Mass and balance envelope chart"
              >
                <defs>
                  <clipPath :id="CLIP_ID">
                    <rect :x="MARGIN_L" :y="MARGIN_T" :width="innerW" :height="innerH" />
                  </clipPath>
                </defs>

                <g class="phi-mb-grid" opacity="0.22" stroke="currentColor" stroke-width="1" :clip-path="`url(#${CLIP_ID})`">
                  <line v-for="(g, i) in xGridLines" :key="'gx-' + i" :x1="g.x1" :y1="g.y1" :x2="g.x2" :y2="g.y2" />
                  <line v-for="(g, i) in yGridLines" :key="'gy-' + i" :x1="g.x1" :y1="g.y1" :x2="g.x2" :y2="g.y2" />
                </g>

                <g :clip-path="`url(#${CLIP_ID})`">
                  <polygon
                    v-if="envelopePointsAttr"
                    fill="rgba(192, 128, 0, 0.12)"
                    stroke="rgb(192, 128, 0)"
                    stroke-width="1.5"
                    :points="envelopePointsAttr"
                  />
                  <polyline
                    v-if="fuelPolyAttr"
                    fill="none"
                    stroke="rgb(0, 200, 80)"
                    stroke-width="1.5"
                    :points="fuelPolyAttr"
                  />
                  <polyline
                    v-if="payloadPolyAttr"
                    fill="none"
                    stroke="rgb(0, 100, 255)"
                    stroke-width="1.5"
                    :points="payloadPolyAttr"
                  />
                  <circle v-if="cgDot" r="5" fill="rgb(255, 60, 60)" :cx="cgDot.x" :cy="cgDot.y" />
                </g>

                <g class="phi-mb-frame" fill="none" stroke="currentColor" stroke-width="1.25" opacity="0.65">
                  <line :x1="MARGIN_L" :y1="MARGIN_T + innerH" :x2="MARGIN_L + innerW" :y2="MARGIN_T + innerH" />
                  <line :x1="MARGIN_L" :y1="MARGIN_T" :x2="MARGIN_L" :y2="MARGIN_T + innerH" />
                </g>

                <g class="phi-mb-x-ticks" fill="currentColor" font-size="10" font-family="system-ui, sans-serif">
                  <g v-for="(t, i) in xAxisTicksSvg" :key="'xt-' + i">
                    <line :x1="t.x" :y1="t.tickY0" :x2="t.x" :y2="t.tickY1" stroke="currentColor" stroke-width="1" />
                    <text :x="t.x" :y="t.labelY" text-anchor="middle" fill="currentColor">{{ t.label }}</text>
                  </g>
                </g>

                <g class="phi-mb-y-ticks" fill="currentColor" font-size="10" font-family="system-ui, sans-serif">
                  <g v-for="(t, i) in yAxisTicksSvg" :key="'yt-' + i">
                    <line :x1="t.tickX0" :y1="t.y" :x2="t.tickX1" :y2="t.y" stroke="currentColor" stroke-width="1" />
                    <text
                      :x="t.labelX"
                      :y="t.y"
                      text-anchor="end"
                      dominant-baseline="middle"
                      fill="currentColor"
                    >
                      {{ t.label }}
                    </text>
                  </g>
                </g>

                <text
                  class="phi-mb-axis-title"
                  :x="MARGIN_L + innerW / 2"
                  :y="chartH - 6"
                  text-anchor="middle"
                  fill="currentColor"
                  font-size="11"
                  font-weight="600"
                  font-family="system-ui, sans-serif"
                >
                  CG (in)
                </text>
                <text
                  class="phi-mb-axis-title"
                  :transform="`translate(18 ${MARGIN_T + innerH / 2}) rotate(-90)`"
                  x="0"
                  y="0"
                  text-anchor="middle"
                  fill="currentColor"
                  font-size="11"
                  font-weight="600"
                  font-family="system-ui, sans-serif"
                >
                  Mass (lb)
                </text>
              </svg>
              <p class="small text-secondary mt-2 mb-0">
                Axes use rounded tick steps from the envelope and offload traces (same data domain as old Phi Flot
                chart).
              </p>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.phi-mb-chart {
  display: block;
  max-width: 100%;
}
</style>
