<script setup lang="ts">
import {
  buildTimeOfDayCommandArgs,
  sendFgExecCommand,
  setFgHttpProperty,
  useFlightGearPanelPropertiesStore,
} from '@openattitude/core';
import { useNow } from '@vueuse/core';
import { computed, ref } from 'vue';

const now = useNow({ interval: 1000 });
const flightGearPanelPropertiesStore = useFlightGearPanelPropertiesStore();

const simGmt = flightGearPanelPropertiesStore.subscribe('/sim/time/gmt', { type: 'string', e: 0.5 });
const simWarp = flightGearPanelPropertiesStore.subscribe('/sim/time/warp', { type: 'int', e: 1 });

const host = computed(() => flightGearPanelPropertiesStore.host.trim());
const canUseSim = computed(() => host.value.length > 0 && flightGearPanelPropertiesStore.isConnected);

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toDateInputValue(d: Date): string {
  const y = d.getFullYear();
  const m = pad2(d.getMonth() + 1);
  const day = pad2(d.getDate());
  return `${y}-${m}-${day}`;
}

function toTimeInputValue(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

function parseLocalDateTime(dateStr: string, timeStr: string): Date | null {
  const t = timeStr.length === 5 ? `${timeStr}:00` : timeStr;
  const d = new Date(`${dateStr}T${t}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Parse `/sim/time/gmt` the same way old Phi did: ISO-like UTC string with optional `Z`. */
function simGmtToUtcMs(gmt: string | null | undefined): number | null {
  if (gmt == null || String(gmt).trim() === '') return null;
  const s = String(gmt).trim();
  const withZone = s.endsWith('Z') || /[+-]\d{2}:?\d{2}$/.test(s) ? s : `${s}Z`;
  const d = new Date(withZone);
  return Number.isNaN(d.getTime()) ? null : d.getTime();
}

const simDate = ref(toDateInputValue(new Date()));
const simTime = ref(toTimeInputValue(new Date()));

const systemTimeDisplay = computed(() =>
  now.value.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' }),
);

const simTimeDisplay = computed(() => {
  const g = simGmt.value;
  if (g == null || String(g).trim() === '') return '—';
  const ms = simGmtToUtcMs(String(g));
  if (ms == null) return String(g);
  return new Date(ms).toUTCString();
});

const previewLocal = computed(() => {
  const d = parseLocalDateTime(simDate.value, simTime.value);
  if (!d) return '—';
  return d.toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'medium' });
});

const applying = ref(false);
const statusMessage = ref('');
const statusKind = ref<'ok' | 'err' | ''>('');

function setStatus(kind: 'ok' | 'err', msg: string) {
  statusKind.value = kind;
  statusMessage.value = msg;
}

function clearStatus() {
  statusKind.value = '';
  statusMessage.value = '';
}

function resetToNow(): void {
  const d = new Date();
  simDate.value = toDateInputValue(d);
  simTime.value = toTimeInputValue(d);
}

function pullFromSimulator(): void {
  const ms = simGmtToUtcMs(simGmt.value != null ? String(simGmt.value) : null);
  if (ms == null) {
    setStatus('err', 'No /sim/time/gmt received yet from FlightGear.');
    return;
  }
  const d = new Date(ms);
  simDate.value = toDateInputValue(d);
  simTime.value = toTimeInputValue(d);
  clearStatus();
}

async function applyDateTimeToSimulator(): Promise<void> {
  clearStatus();
  if (!host.value) {
    setStatus('err', 'Set a FlightGear host (Settings or ?fgfs=) and wait for a connection.');
    return;
  }
  const target = parseLocalDateTime(simDate.value, simTime.value);
  if (!target) {
    setStatus('err', 'Invalid date or time.');
    return;
  }
  const curMs = simGmtToUtcMs(simGmt.value != null ? String(simGmt.value) : null);
  if (curMs == null) {
    setStatus('err', 'Waiting for /sim/time/gmt from the simulator. Is FlightGear running with httpd?');
    return;
  }
  const w = Number(simWarp.value ?? 0);
  const deltaSec = (target.getTime() - curMs) / 1000;
  const newWarp = Math.round(w + deltaSec);

  applying.value = true;
  try {
    const res = await setFgHttpProperty({
      host: host.value,
      propertyPath: 'sim/time/warp',
      value: newWarp,
    });
    if (!res.ok) {
      const t = await res.text().catch(() => '');
      setStatus('err', `HTTP ${res.status}${t ? `: ${t.slice(0, 200)}` : ''}`);
      return;
    }
    setStatus('ok', 'Applied warp to match the chosen date & time.');
  } catch (e) {
    setStatus('err', e instanceof Error ? e.message : String(e));
  } finally {
    applying.value = false;
  }
}

/** Presets that only change local time fields (same as before). */
const timePresets = [
  { label: 'Midnight', h: 0, m: 0 },
  { label: 'Dawn', h: 6, m: 0 },
  { label: 'Morning', h: 9, m: 0 },
  { label: 'Noon', h: 12, m: 0 },
  { label: 'Afternoon', h: 15, m: 0 },
  { label: 'Dusk', h: 18, m: 0 },
  { label: 'Evening', h: 21, m: 0 },
] as const;

function applyLocalPreset(h: number, m: number): void {
  simTime.value = `${pad2(h)}:${pad2(m)}:00`;
}

/** FG `timeofday` command tokens (see {@code TimeManager.cxx} / old Phi). */
const fgDayPresets = [
  { label: 'Real time', token: 'real' as const },
  { label: 'Dawn', token: 'dawn' as const },
  { label: 'Morning', token: 'morning' as const },
  { label: 'Noon', token: 'noon' as const },
  { label: 'Afternoon', token: 'afternoon' as const },
  { label: 'Dusk', token: 'dusk' as const },
  { label: 'Evening', token: 'evening' as const },
  { label: 'Midnight', token: 'midnight' as const },
] as const;

async function runTimeOfDayCommand(token: string): Promise<void> {
  clearStatus();
  if (!canUseSim.value) {
    setStatus('err', 'Connect to FlightGear (PropertyListener) to run time-of-day commands.');
    return;
  }
  applying.value = true;
  try {
    sendFgExecCommand(
      (line) => flightGearPanelPropertiesStore.sendPropertyListenerRaw(line),
      'timeofday',
      buildTimeOfDayCommandArgs(token, 0),
    );
    setStatus('ok', `Sent timeofday “${token}” to FlightGear.`);
  } catch (e) {
    setStatus('err', e instanceof Error ? e.message : String(e));
  } finally {
    applying.value = false;
  }
}
</script>

<template>
  <div class="environment-datetime">
    <div
      v-if="statusMessage"
      class="alert border shadow-sm small"
      role="status"
      :class="statusKind === 'ok' ? 'alert-success' : 'alert-danger'"
    >
      {{ statusMessage }}
    </div>

    <div class="alert alert-secondary border shadow-sm small" role="note">
      <strong>Apply</strong> uses <code class="text-info">POST /json/sim/time/warp</code> (same host as PropertyListener).
      <strong>Time-of-day</strong> presets use the PropertyListener WebSocket <code class="text-info">exec</code> verb
      (<code>timeofday</code> fgcommand) — same server-side path as <code>/run.cgi</code>, without HTTP.
    </div>

    <div class="card border shadow-sm mb-4">
      <div class="card-header">System clock</div>
      <div class="card-body">
        <p class="mb-0 text-secondary small">
          Reference time on this machine (updates every second).
        </p>
        <p class="h5 mt-2 mb-0 font-monospace">{{ systemTimeDisplay }}</p>
      </div>
    </div>

    <div class="card border shadow-sm mb-4">
      <div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
        <span>Simulation time (FlightGear)</span>
        <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="!canUseSim" @click="pullFromSimulator">
          Copy from simulator
        </button>
      </div>
      <div class="card-body">
        <p class="mb-0 text-secondary small">Current <code>/sim/time/gmt</code> (UTC).</p>
        <p class="h6 mt-2 mb-0 font-monospace text-break">{{ simTimeDisplay }}</p>
        <p class="small text-secondary mb-0 mt-2">
          Warp: <span class="font-monospace">{{ simWarp ?? '—' }}</span> s
        </p>
      </div>
    </div>

    <div class="card border shadow-sm mb-4">
      <div class="card-header">Simulation date &amp; time</div>
      <div class="card-body">
        <p class="text-secondary small mb-3">
          Choose the date and local time you want the simulation to represent, then <strong>Apply to simulator</strong>.
          This adjusts <code>/sim/time/warp</code> relative to the current sim epoch (same idea as old Phi’s date/time
          picker).
        </p>
        <div class="row g-3 align-items-end">
          <div class="col-sm-6 col-md-4">
            <label for="phi2-sim-date" class="form-label">Date</label>
            <input id="phi2-sim-date" v-model="simDate" type="date" class="form-control" />
          </div>
          <div class="col-sm-6 col-md-4">
            <label for="phi2-sim-time" class="form-label">Time</label>
            <input id="phi2-sim-time" v-model="simTime" type="time" class="form-control" step="1" />
          </div>
        </div>
        <hr class="my-4" />
        <h3 class="h6 text-secondary">Preview (local interpretation)</h3>
        <p class="mb-0 font-monospace">{{ previewLocal }}</p>
      </div>
    </div>

    <div class="card border shadow-sm mb-4">
      <div class="card-header">Time of day — adjust form only</div>
      <div class="card-body">
        <p class="text-secondary small mb-3">
          Fills only the <strong>time</strong> fields above (local). Use <strong>Apply to simulator</strong> to push the
          combined date/time, or use the FlightGear presets below.
        </p>
        <div class="d-flex flex-wrap gap-2">
          <button
            v-for="p in timePresets"
            :key="p.label"
            type="button"
            class="btn btn-outline-secondary btn-sm"
            @click="applyLocalPreset(p.h, p.m)"
          >
            {{ p.label }}
          </button>
        </div>
      </div>
    </div>

    <div class="card border shadow-sm mb-4">
      <div class="card-header">Time of day — FlightGear presets</div>
      <div class="card-body">
        <p class="text-secondary small mb-3">
          Runs the <code>timeofday</code> fgcommand (sun position / day phase), same as old Phi’s “Time of today”
          buttons.
        </p>
        <div class="d-flex flex-wrap gap-2">
          <button
            v-for="p in fgDayPresets"
            :key="p.token"
            type="button"
            class="btn btn-outline-primary btn-sm"
            :disabled="!canUseSim || applying"
            @click="runTimeOfDayCommand(p.token)"
          >
            {{ p.label }}
          </button>
        </div>
      </div>
    </div>

    <div class="card border shadow-sm">
      <div class="card-body d-flex flex-wrap align-items-center gap-2">
        <button
          type="button"
          class="btn btn-primary"
          :disabled="!canUseSim || applying"
          @click="applyDateTimeToSimulator"
        >
          <span v-if="applying" class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true" />
          Apply to simulator
        </button>
        <button type="button" class="btn btn-outline-secondary" :disabled="applying" @click="resetToNow">
          Reset form to now
        </button>
      </div>
    </div>
  </div>
</template>
