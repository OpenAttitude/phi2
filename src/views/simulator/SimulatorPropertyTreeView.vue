<script setup lang="ts">
import type { FgJsonProperty } from '@/api/flightgearJson';
import { fetchJsonPropertyNode } from '@/api/flightgearJson';
import PropertyTreeItem from '@/components/PropertyTreeItem.vue';
import { useFlightGearPanelPropertiesStore } from '@openattitude/core';
import { computed, ref, watch } from 'vue';

const flightGearPanelPropertiesStore = useFlightGearPanelPropertiesStore();
const host = computed(() => flightGearPanelPropertiesStore.host.trim());

const rootChildren = ref<FgJsonProperty[]>([]);
const loading = ref(false);
const error = ref('');
const jumpPath = ref('sim/time');

async function loadRoot(): Promise<void> {
  if (!host.value) {
    rootChildren.value = [];
    return;
  }
  loading.value = true;
  error.value = '';
  try {
    const data = await fetchJsonPropertyNode(host.value, '/', 1);
    rootChildren.value = data.children ?? [];
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
    rootChildren.value = [];
  } finally {
    loading.value = false;
  }
}

watch(host, () => loadRoot(), { immediate: true });

async function jumpToPath(): Promise<void> {
  const raw = jumpPath.value.trim().replace(/^\/+/, '');
  if (!raw || !host.value) return;
  loading.value = true;
  error.value = '';
  try {
    const data = await fetchJsonPropertyNode(host.value, `/${raw}`, 1);
    rootChildren.value = [data];
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
    rootChildren.value = [];
  } finally {
    loading.value = false;
  }
}

function resetRoot(): void {
  jumpPath.value = '';
  loadRoot();
}
</script>

<template>
  <div class="simulator-property-tree">
    <h2 class="h5 mb-3">Property tree</h2>
    <p class="text-secondary small">
      Loads each subtree with <code class="text-info">GET /json/&lt;path&gt;?d=1&amp;i=y</code> (same as old Phi’s
      <code>jquery.get('/json' + path)</code>). FlightGear’s PropertyListener WebSocket <code>get</code> does not
      return nested <code>children</code>, so this view cannot be driven by WS alone. Requires the <code>--httpd</code>
      port (same host as PropertyListener).
    </p>

    <div v-if="!host" class="alert alert-warning small">
      Set a FlightGear host in <strong>Settings</strong> or <code class="text-info">?fgfs=host:port</code>.
    </div>

    <template v-else>
      <div class="card border shadow-sm mb-3">
        <div class="card-body py-2 d-flex flex-wrap gap-2 align-items-center">
          <label class="small mb-0 text-secondary" for="phi2-jump-path">Open path</label>
          <input
            id="phi2-jump-path"
            v-model="jumpPath"
            type="text"
            class="form-control form-control-sm flex-grow-1"
            style="min-width: 12rem"
            placeholder="sim/time"
            autocomplete="off"
            @keydown.enter.prevent="jumpToPath"
          />
          <button type="button" class="btn btn-primary btn-sm" :disabled="loading" @click="jumpToPath">Go</button>
          <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="loading" @click="resetRoot">
            Root
          </button>
        </div>
      </div>

      <div v-if="error" class="alert alert-danger small">{{ error }}</div>

      <div v-if="loading" class="text-secondary small py-3">
        <span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
        Loading…
      </div>

      <ul v-else class="list-unstyled border rounded p-2 bg-body-tertiary">
        <PropertyTreeItem v-for="c in rootChildren" :key="c.path" :host="host" :node="c" />
      </ul>
      <p v-if="!loading && !error && rootChildren.length === 0" class="text-secondary small mb-0">
        No children returned (empty tree or path not found).
      </p>
    </template>
  </div>
</template>
