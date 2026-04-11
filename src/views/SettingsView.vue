<script setup lang="ts">
import SettingsMapPanel from '@/components/SettingsMapPanel.vue';
import SettingsProfilesPanel from '@/components/SettingsProfilesPanel.vue';
import { fgfsHostFromQuery } from '@/utils/fgfsFromRoute';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const props = defineProps<{
  fgfs?: string;
}>();

const route = useRoute();
const router = useRouter();

const fgfsInput = ref('');
const tab = ref<'connection' | 'profiles' | 'map'>('connection');

watch(
  () => [props.fgfs, route.query.fgfs] as const,
  () => {
    fgfsInput.value = fgfsHostFromQuery(route.query.fgfs) || props.fgfs?.trim() || '';
  },
  { immediate: true },
);

const pendingQuery = computed(() => {
  const q: Record<string, string> = {};
  if (fgfsInput.value.trim()) q.fgfs = fgfsInput.value.trim();
  return q;
});

function applyAndGoHome() {
  router.push({ name: 'home', query: pendingQuery.value });
}

function clearHost() {
  fgfsInput.value = '';
}
</script>

<template>
  <div class="container-fluid py-4 px-3 text-body">
    <h1 class="h3 mb-3">
      <i class="bi bi-gear-fill me-2" aria-hidden="true" />
      Settings
    </h1>

    <ul class="nav nav-tabs mb-4" role="tablist">
      <li class="nav-item" role="presentation">
        <button
          type="button"
          class="nav-link"
          :class="{ active: tab === 'connection' }"
          role="tab"
          :aria-selected="tab === 'connection'"
          @click="tab = 'connection'"
        >
          Connection
        </button>
      </li>
      <li class="nav-item" role="presentation">
        <button
          type="button"
          class="nav-link"
          :class="{ active: tab === 'profiles' }"
          role="tab"
          :aria-selected="tab === 'profiles'"
          @click="tab = 'profiles'"
        >
          UI profiles
        </button>
      </li>
      <li class="nav-item" role="presentation">
        <button
          type="button"
          class="nav-link"
          :class="{ active: tab === 'map' }"
          role="tab"
          :aria-selected="tab === 'map'"
          @click="tab = 'map'"
        >
          Map
        </button>
      </li>
    </ul>

    <div v-show="tab === 'connection'">
      <p class="text-secondary small mb-4">
        Stored in the URL query string (bookmarkable). FlightGear must expose the generic PropertyListener WebSocket on
        the host you configure (<code class="text-info">ws://&lt;host&gt;/PropertyListener</code>).
      </p>

      <form class="card border shadow-sm" @submit.prevent="applyAndGoHome">
        <div class="card-body">
          <h2 class="h5 mb-3">PropertyListener host</h2>
          <div class="mb-3">
            <label for="phi2-fgfs" class="form-label">Host</label>
            <input
              id="phi2-fgfs"
              v-model="fgfsInput"
              type="text"
              class="form-control"
              placeholder="127.0.0.1:8080"
              autocomplete="off"
            />
            <div class="form-text text-secondary">
              Hostname or <code class="text-info">host:port</code> — omit the <code class="text-info">ws://</code> prefix.
              Leave empty to run without a sim connection.
            </div>
          </div>
          <div class="d-flex flex-wrap gap-2">
            <button type="submit" class="btn btn-primary">
              <i class="bi bi-check2-circle me-1" aria-hidden="true" />
              Save &amp; return home
            </button>
            <RouterLink class="btn btn-outline-secondary" :to="{ name: 'home', query: { ...route.query } }">
              Cancel
            </RouterLink>
            <button type="button" class="btn btn-outline-warning" @click="clearHost">Clear host</button>
          </div>
        </div>
      </form>
    </div>

    <div v-show="tab === 'profiles'">
      <SettingsProfilesPanel />
    </div>

    <div v-show="tab === 'map'">
      <SettingsMapPanel />
    </div>
  </div>
</template>

<style scoped>
:where(.form-control:focus) {
  border-color: var(--bs-info);
  box-shadow: 0 0 0 0.2rem rgba(13, 202, 240, 0.15);
}
</style>
