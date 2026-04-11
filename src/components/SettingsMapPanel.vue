<script setup lang="ts">
import PhiMapCanvas from '@/components/PhiMapCanvas.vue';
import { migrateMapConfig } from '@/config/phiMapProfileMigration';
import { usePhiAppConfigStore } from '@/stores/phiAppConfigStore';
import { computed, ref, watch } from 'vue';

const phiAppConfig = usePhiAppConfigStore();

const mapJsonDraft = ref('');
const mapMsg = ref('');
const mapMsgKind = ref<'ok' | 'err' | ''>('');

function syncDraftFromProfile(): void {
  const m = phiAppConfig.activeProfile.ui.map;
  mapJsonDraft.value = JSON.stringify(m ?? {}, null, 2);
  mapMsg.value = '';
  mapMsgKind.value = '';
}

watch(
  () => phiAppConfig.activeProfile.id,
  () => syncDraftFromProfile(),
);

syncDraftFromProfile();

const previewHeight = computed(() => '200px');

function setMapMsg(kind: 'ok' | 'err' | '', msg: string): void {
  mapMsgKind.value = kind;
  mapMsg.value = msg;
}

function applyMapJson(): void {
  const text = mapJsonDraft.value.trim();
  if (!text || text === '{}') {
    phiAppConfig.updateActiveProfile({ ui: { map: undefined } });
    setMapMsg('ok', 'Cleared profile map overrides (built-in OSM basemap only).');
    return;
  }
  try {
    const parsed = JSON.parse(text) as unknown;
    const migrated = migrateMapConfig(parsed);
    if (migrated === undefined) {
      setMapMsg('err', 'Parsed JSON did not yield a valid map configuration.');
      return;
    }
    phiAppConfig.updateActiveProfile({ ui: { map: migrated } });
    setMapMsg('ok', 'Saved map configuration to the active profile.');
  } catch (e) {
    setMapMsg('err', e instanceof Error ? e.message : String(e));
  }
}

function resetDraft(): void {
  syncDraftFromProfile();
  setMapMsg('', '');
}
</script>

<template>
  <div class="settings-map-panel">
    <h2 class="h5 mb-3">
      <i class="bi bi-map me-2" aria-hidden="true" />
      Map (profile)
    </h2>
    <p class="text-secondary small mb-3">
      MapLibre GL reads <code class="text-info">ui.map</code> from the active UI profile. Append
      <code class="text-info">sources</code> and <code class="text-info">layers</code> (same shape as a
      <a
        class="link-info"
        href="https://maplibre.org/maplibre-style-spec/"
        target="_blank"
        rel="noopener noreferrer"
        >MapLibre style</a
      >) to add raster or vector tile layers without code changes. Set
      <code class="text-info">replaceBasemapLayers</code> to <code>true</code> and supply a full stack if you want to
      drop the default OSM basemap. Optional <code class="text-info">flightPathMaxPoints</code> (integer ≥ 2, default
      60) caps the own-ship trail length; the trail is hidden until you turn on <strong>Flight path</strong> in the map’s
      <strong>Layers</strong> control (top-left).
    </p>

    <div class="card border shadow-sm mb-3">
      <div class="card-header small fw-semibold">Preview (active profile)</div>
      <div class="card-body p-2">
        <PhiMapCanvas variant="widget" :height="previewHeight" />
      </div>
    </div>

    <div class="mb-2">
      <label for="phi2-map-json" class="form-label small mb-1">Profile <code class="text-info">ui.map</code> JSON</label>
      <textarea
        id="phi2-map-json"
        v-model="mapJsonDraft"
        class="form-control font-monospace small"
        rows="14"
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
      />
    </div>
    <div class="d-flex flex-wrap gap-2 mb-2">
      <button type="button" class="btn btn-primary btn-sm" @click="applyMapJson">Apply to profile</button>
      <button type="button" class="btn btn-outline-secondary btn-sm" @click="resetDraft">Revert draft</button>
    </div>
    <p v-if="mapMsg" class="small mb-0" :class="mapMsgKind === 'err' ? 'text-danger' : 'text-success'">{{ mapMsg }}</p>
  </div>
</template>
