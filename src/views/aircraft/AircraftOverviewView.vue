<script setup lang="ts">
import { aircraftThumbnailUrl, fetchSimDescription, fetchSimLongDescription } from '@/api/simAircraft';
import { useFlightGearPanelPropertiesStore } from '@openattitude/core';
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();
const settingsTo = computed(() => ({ name: 'settings' as const, query: { ...route.query } }));

const fgStore = useFlightGearPanelPropertiesStore();
const host = computed(() => fgStore.host.trim());

const description = ref('');
const longDescription = ref('');
const loadError = ref('');
const loading = ref(false);
const thumbBust = ref(Date.now());
const thumbFailed = ref(false);

const thumbnailSrc = computed(() => (host.value ? aircraftThumbnailUrl(host.value, thumbBust.value) : ''));

async function load(): Promise<void> {
  loadError.value = '';
  thumbFailed.value = false;
  if (!host.value) {
    description.value = '';
    longDescription.value = '';
    return;
  }
  loading.value = true;
  try {
    const [d, ld] = await Promise.all([fetchSimDescription(host.value), fetchSimLongDescription(host.value)]);
    description.value = d;
    longDescription.value = ld;
  } catch (e) {
    loadError.value = e instanceof Error ? e.message : String(e);
    description.value = '';
    longDescription.value = '';
  } finally {
    loading.value = false;
  }
}

watch(host, () => {
  thumbBust.value = Date.now();
  void load();
});

void load();

function retryThumb(): void {
  thumbBust.value = Date.now();
  thumbFailed.value = false;
}
</script>

<template>
  <div class="aircraft-overview text-body">
    <p v-if="!host" class="text-secondary">
      Set a FlightGear host (e.g. <code class="text-info">?fgfs=127.0.0.1:5701</code> or
      <RouterLink :to="settingsTo">Settings</RouterLink>) to load the current aircraft splash and
      descriptions.
    </p>

    <template v-else>
      <div v-if="loadError" class="alert alert-warning" role="status">{{ loadError }}</div>
      <div v-else-if="loading" class="text-secondary small">Loading aircraft info…</div>

      <div class="card border shadow-sm overflow-hidden">
        <div class="ratio ratio-21x9 bg-body-secondary border-bottom border-secondary">
          <img
            v-if="!thumbFailed"
            class="object-fit-contain p-2"
            :src="thumbnailSrc"
            alt="Aircraft splash"
            @error="thumbFailed = true"
          />
          <div v-else class="d-flex flex-column align-items-center justify-content-center p-4 text-secondary small">
            <p class="mb-2">No splash image at <code class="text-info">/aircraft-dir/thumbnail.jpg</code>.</p>
            <button type="button" class="btn btn-sm btn-outline-secondary" @click="retryThumb">Retry</button>
          </div>
        </div>
        <div class="card-body">
          <h2 class="h5 card-title">{{ description || 'Aircraft' }}</h2>
          <p v-if="longDescription" class="card-text text-secondary small mb-0 text-pre-wrap">{{ longDescription }}</p>
          <p v-else-if="!loading && !loadError" class="card-text text-secondary small mb-0">
            No long description from <code class="text-info">/sim/long-description</code>.
          </p>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.text-pre-wrap {
  white-space: pre-wrap;
}
</style>
