<script setup lang="ts">
import { fetchSimChecklists, type FgChecklist } from '@/api/simChecklists';
import { useFlightGearPanelPropertiesStore } from '@openattitude/core';
import { computed, ref, watch } from 'vue';

const fgStore = useFlightGearPanelPropertiesStore();
const host = computed(() => fgStore.host.trim());

const checklists = ref<FgChecklist[]>([]);
const loadError = ref('');
const loading = ref(false);

/** Open panel index (Bootstrap accordion); mirrors old Phi jQuery UI accordion {@code active}. */
const openIdx = ref<number | null>(null);

const selectedChecklist = fgStore.subscribe('/sim/gui/dialogs/checklist/selected-checklist', {
  type: 'string',
  e: 0,
});

function applySelectedTitle(title: string): void {
  const t = title.trim();
  if (!t) return;
  const idx = checklists.value.findIndex((c) => c.title === t);
  if (idx >= 0) openIdx.value = idx;
}

async function load(): Promise<void> {
  loadError.value = '';
  if (!host.value) {
    checklists.value = [];
    openIdx.value = null;
    return;
  }
  loading.value = true;
  try {
    checklists.value = await fetchSimChecklists(host.value);
    applySelectedTitle(String(selectedChecklist.value ?? ''));
  } catch (e) {
    loadError.value = e instanceof Error ? e.message : String(e);
    checklists.value = [];
    openIdx.value = null;
  } finally {
    loading.value = false;
  }
}

watch(host, () => {
  void load();
});

watch(selectedChecklist, (v) => {
  applySelectedTitle(String(v ?? ''));
});

watch(checklists, () => {
  applySelectedTitle(String(selectedChecklist.value ?? ''));
});

void load();

function toggle(idx: number): void {
  openIdx.value = openIdx.value === idx ? null : idx;
}

function isOpen(idx: number): boolean {
  return openIdx.value === idx;
}

const accordionId = 'phi2-aircraft-checklists';
</script>

<template>
  <div class="aircraft-checklists text-body">
    <p class="text-secondary small mb-3">
      Loaded from <code class="text-info">/json/sim/checklists?d=3</code> like old Phi. When the simulator changes the
      selected checklist (<code class="text-info">/sim/gui/dialogs/checklist/selected-checklist</code>), the matching
      section opens here.
    </p>

    <div v-if="!host" class="text-secondary">
      Set a FlightGear host to load checklists.
    </div>

    <template v-else>
      <div class="d-flex flex-wrap align-items-center gap-2 mb-3">
        <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="loading" @click="load">
          <span v-if="loading" class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true" />
          Refresh
        </button>
      </div>

      <div v-if="loadError" class="alert alert-warning" role="status">{{ loadError }}</div>
      <div v-else-if="loading && checklists.length === 0" class="text-secondary small">Loading checklists…</div>
      <div v-else-if="checklists.length === 0" class="text-secondary small">No checklists reported for this aircraft.</div>

      <div v-else :id="accordionId" class="accordion accordion-flush shadow-sm border rounded overflow-hidden">
        <div v-for="(cl, idx) in checklists" :key="idx" class="accordion-item bg-body">
          <h2 :id="`${accordionId}-h-${idx}`" class="accordion-header">
            <button
              type="button"
              class="accordion-button py-2"
              :class="{
                collapsed: !isOpen(idx),
                'text-danger': cl.abnormal,
                'bg-danger-subtle': cl.abnormal,
              }"
              :aria-expanded="isOpen(idx)"
              :aria-controls="`${accordionId}-c-${idx}`"
              @click="toggle(idx)"
            >
              {{ cl.title }}
            </button>
          </h2>
          <div
            :id="`${accordionId}-c-${idx}`"
            class="accordion-collapse collapse"
            :class="{ show: isOpen(idx) }"
            role="region"
            :aria-labelledby="`${accordionId}-h-${idx}`"
          >
            <div class="accordion-body p-0">
              <ul class="list-group list-group-flush small mb-0">
                <li
                  v-for="(it, j) in cl.items"
                  :key="j"
                  class="list-group-item d-flex flex-wrap justify-content-between gap-2 align-items-baseline px-3 py-2"
                >
                  <span class="text-break flex-grow-1" style="min-width: 8rem">{{ it.name }}</span>
                  <span class="text-secondary text-break" style="max-width: 55%">{{ it.value }}</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
