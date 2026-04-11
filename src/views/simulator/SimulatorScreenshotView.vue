<script setup lang="ts">
import type { FlightGearScreenshotImageFormat } from '@openattitude/core';
import { flightGearScreenshotUrl, useFlightGearPanelPropertiesStore } from '@openattitude/core';
import { computed, ref, watchEffect } from 'vue';

const flightGearPanelPropertiesStore = useFlightGearPanelPropertiesStore();
const host = computed(() => flightGearPanelPropertiesStore.host.trim());

const imageFormat = ref<FlightGearScreenshotImageFormat>('jpg');
const windowName = ref('');
const canvasIndex = ref<string>('');
const intervalSeconds = ref(5);
const autoRefresh = ref(true);

const imgUrl = ref('');
const loadError = ref('');

function parseCanvasIndex(): number | undefined {
  const s = canvasIndex.value.trim();
  if (!s) return undefined;
  const n = Number.parseInt(s, 10);
  return Number.isFinite(n) ? n : undefined;
}

function bumpScreenshotUrl(): void {
  const h = host.value;
  if (!h) {
    imgUrl.value = '';
    return;
  }
  loadError.value = '';
  const ci = parseCanvasIndex();
  imgUrl.value = flightGearScreenshotUrl(h, {
    type: imageFormat.value,
    window: windowName.value.trim() || undefined,
    canvasindex: ci,
    cacheBust: Date.now(),
  });
}

/** Host + capture options + interval; re-subscribes when any change. */
watchEffect((onCleanup) => {
  if (!host.value) {
    imgUrl.value = '';
    loadError.value = '';
    return;
  }
  void intervalSeconds.value;
  void autoRefresh.value;

  bumpScreenshotUrl();
  if (!autoRefresh.value) {
    return;
  }
  const sec = Number(intervalSeconds.value);
  const clamped = Number.isFinite(sec) ? Math.min(300, Math.max(1, sec)) : 5;
  const ms = clamped * 1000;
  const id = window.setInterval(bumpScreenshotUrl, ms);
  onCleanup(() => window.clearInterval(id));
});

function onImgError(): void {
  loadError.value =
    'Image failed to load. Check that FlightGear is running with --httpd and that /screenshot is allowed for this host.';
}

const intervalBoundsOk = computed(() => intervalSeconds.value >= 1 && intervalSeconds.value <= 300);
</script>

<template>
  <div class="simulator-screenshot">
    <h2 class="h5 mb-3">Screenshot</h2>

    <p class="text-secondary small mb-3">
      Live view from FlightGear’s <code class="text-info">GET /screenshot</code> endpoint (same idea as old Phi’s
      Simulator screenshot panel). Uses the same host as PropertyListener.
    </p>

    <div v-if="!host" class="alert alert-warning small border shadow-sm">
      Set a FlightGear host in <strong>Settings</strong> or <code class="text-info">?fgfs=127.0.0.1:5500</code>.
    </div>

    <template v-else>
      <div class="card border shadow-sm mb-3">
        <div class="card-body">
          <div class="row g-3 align-items-end">
            <div class="col-sm-6 col-md-4">
              <label for="phi2-shot-format" class="form-label small text-secondary">Format</label>
              <select id="phi2-shot-format" v-model="imageFormat" class="form-select form-select-sm">
                <option value="jpg">JPEG</option>
                <option value="png">PNG</option>
              </select>
            </div>
            <div class="col-sm-6 col-md-4">
              <label for="phi2-shot-interval" class="form-label small text-secondary">Refresh every (seconds)</label>
              <input
                id="phi2-shot-interval"
                v-model.number="intervalSeconds"
                type="number"
                class="form-control form-control-sm"
                min="1"
                max="300"
                step="1"
              />
            </div>
            <div class="col-12 col-md-4">
              <div class="form-check mt-md-4">
                <input id="phi2-shot-auto" v-model="autoRefresh" class="form-check-input" type="checkbox" />
                <label class="form-check-label small" for="phi2-shot-auto">Auto-refresh</label>
              </div>
            </div>
            <div class="col-sm-6 col-md-6">
              <label for="phi2-shot-window" class="form-label small text-secondary">Window name (optional)</label>
              <input
                id="phi2-shot-window"
                v-model="windowName"
                type="text"
                class="form-control form-control-sm font-monospace"
                placeholder="e.g. main window from FG config"
                autocomplete="off"
              />
            </div>
            <div class="col-sm-6 col-md-6">
              <label for="phi2-shot-canvas" class="form-label small text-secondary">Canvas index (optional)</label>
              <input
                id="phi2-shot-canvas"
                v-model="canvasIndex"
                type="text"
                class="form-control form-control-sm font-monospace"
                inputmode="numeric"
                placeholder="integer, or leave empty"
                autocomplete="off"
              />
            </div>
          </div>
          <div class="d-flex flex-wrap gap-2 mt-3">
            <button type="button" class="btn btn-primary btn-sm" @click="bumpScreenshotUrl">Refresh now</button>
            <span v-if="!intervalBoundsOk" class="small text-warning align-self-center">Use 1–300 seconds.</span>
          </div>
        </div>
      </div>

      <div v-if="loadError" class="alert alert-danger small border shadow-sm">{{ loadError }}</div>

      <div class="border rounded shadow-sm overflow-hidden bg-body-tertiary">
        <img
          v-if="imgUrl"
          :key="imgUrl"
          :src="imgUrl"
          class="d-block w-100 h-auto"
          alt="FlightGear screenshot"
          @error="onImgError"
        />
      </div>
    </template>
  </div>
</template>
