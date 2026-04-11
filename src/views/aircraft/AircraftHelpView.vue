<script setup lang="ts">
import { fetchSimDescription, fetchSimLongDescription, fetchSimHelp, type SimHelpBlock } from '@/api/simAircraft';
import { useFlightGearPanelPropertiesStore } from '@openattitude/core';
import { computed, ref, watch } from 'vue';

const fgStore = useFlightGearPanelPropertiesStore();
const host = computed(() => fgStore.host.trim());

const description = ref('');
const longDescription = ref('');
const helpTitle = ref('');
const blocks = ref<SimHelpBlock[]>([]);
const loadError = ref('');
const loading = ref(false);

async function load(): Promise<void> {
  loadError.value = '';
  if (!host.value) {
    description.value = '';
    longDescription.value = '';
    helpTitle.value = '';
    blocks.value = [];
    return;
  }
  loading.value = true;
  try {
    const [d, ld, help] = await Promise.all([
      fetchSimDescription(host.value),
      fetchSimLongDescription(host.value),
      fetchSimHelp(host.value),
    ]);
    description.value = d;
    longDescription.value = ld;
    helpTitle.value = help.title;
    blocks.value = help.blocks;
  } catch (e) {
    loadError.value = e instanceof Error ? e.message : String(e);
    helpTitle.value = '';
    blocks.value = [];
  } finally {
    loading.value = false;
  }
}

watch(host, () => {
  void load();
});

void load();
</script>

<template>
  <div class="aircraft-help text-body">
    <p v-if="!host" class="text-secondary">
      Set a FlightGear host to load aircraft help from <code class="text-info">/json/sim/help</code> (same as old Phi
      Aircraft → Help).
    </p>

    <template v-else>
      <div v-if="loadError" class="alert alert-warning" role="status">{{ loadError }}</div>
      <div v-else-if="loading" class="text-secondary small mb-3">Loading help…</div>

      <div v-if="longDescription.trim().length" class="card border shadow-sm mb-4">
        <div class="card-header fw-semibold">{{ description || 'Aircraft' }}</div>
        <div class="card-body small text-pre-wrap">{{ longDescription }}</div>
      </div>

      <div class="table-responsive shadow-sm">
        <table class="table table-bordered table-sm align-middle mb-0 bg-body">
          <thead>
            <tr>
              <th colspan="2" class="bg-body-secondary py-2 px-3 text-start fw-semibold">
                {{ helpTitle || 'Aircraft help' }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, idx) in blocks" :key="idx">
              <template v-if="row.type === 'line' || row.type === 'text'">
                <td colspan="2" class="small">
                  <template v-if="row.type === 'line'">{{ row.text }}</template>
                  <div v-else class="phi-aircraft-help-md" v-html="row.html" />
                </td>
              </template>
              <template v-else-if="row.type === 'key'">
                <td class="text-nowrap small">
                  <span class="text-secondary me-1">Key</span>
                  <span class="fw-semibold font-monospace">{{ row.name }}</span>
                </td>
                <td class="small">{{ row.desc }}</td>
              </template>
            </tr>
            <tr v-if="!loading && !loadError && blocks.length === 0">
              <td colspan="2" class="text-secondary small">No structured help from the simulator.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>

<style scoped>
.text-pre-wrap {
  white-space: pre-wrap;
}

.phi-aircraft-help-md :deep(p:last-child) {
  margin-bottom: 0;
}
</style>
