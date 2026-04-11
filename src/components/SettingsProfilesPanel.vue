<script setup lang="ts">
import { PHI_MAIN_NAV_ITEMS } from '@/config/phiAppConfigConstants';
import { usePhiAppConfigStore } from '@/stores/phiAppConfigStore';
import { computed, ref, watch } from 'vue';

const phiAppConfig = usePhiAppConfigStore();

const profileLabelDraft = ref('');
const importText = ref('');
const importMessage = ref('');
const importKind = ref<'ok' | 'err' | ''>('');
const fileInputRef = ref<HTMLInputElement | null>(null);

const activeId = computed({
  get: () => phiAppConfig.bundle.activeProfileId,
  set: (id: string) => phiAppConfig.setActiveProfileId(id),
});

const hiddenSet = computed(() => new Set(phiAppConfig.activeProfile.ui.hiddenNavRouteNames ?? []));

function navShown(routeName: string): boolean {
  return !hiddenSet.value.has(routeName);
}

function setNavShown(routeName: string, shown: boolean): void {
  const next = new Set(hiddenSet.value);
  if (shown) next.delete(routeName);
  else next.add(routeName);
  phiAppConfig.updateActiveProfile({ ui: { hiddenNavRouteNames: [...next] } });
}

function syncLabelDraft(): void {
  profileLabelDraft.value = phiAppConfig.activeProfile.label;
}

syncLabelDraft();

watch(
  () => phiAppConfig.activeProfile.id,
  () => syncLabelDraft(),
);

function applyLabel(): void {
  phiAppConfig.updateActiveProfile({ label: profileLabelDraft.value });
}

function onNewProfile(): void {
  const name = window.prompt('Profile name', 'New profile')?.trim();
  if (!name) return;
  phiAppConfig.addProfile(name);
  syncLabelDraft();
}

function onDuplicate(): void {
  phiAppConfig.duplicateActiveProfile();
  syncLabelDraft();
}

function onDelete(): void {
  if (phiAppConfig.bundle.profiles.length <= 1) return;
  if (!window.confirm(`Delete profile “${phiAppConfig.activeProfile.label}”?`)) return;
  phiAppConfig.deleteProfile(phiAppConfig.activeProfile.id);
  syncLabelDraft();
}

function setImportMsg(kind: 'ok' | 'err' | '', msg: string): void {
  importKind.value = kind;
  importMessage.value = msg;
}

function downloadExport(): void {
  const json = phiAppConfig.exportBundleJsonPretty();
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `phi2-app-config-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  setImportMsg('ok', 'Export downloaded.');
}

function doImport(mode: 'replace-all' | 'merge'): void {
  const text = importText.value.trim();
  if (!text) {
    setImportMsg('err', 'Paste JSON or choose a file first.');
    return;
  }
  const res = phiAppConfig.importFromExportJson(text, mode);
  if (!res.ok) {
    setImportMsg('err', res.error);
    return;
  }
  const w = res.warnings.length ? ` ${res.warnings.join(' ')}` : '';
  setImportMsg('ok', mode === 'replace-all' ? `Replaced all profiles.${w}` : `Merged profiles.${w}`);
  syncLabelDraft();
}

function onPickFile(): void {
  fileInputRef.value?.click();
}

function onFileChange(ev: Event): void {
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    importText.value = String(reader.result ?? '');
    setImportMsg('ok', `Loaded “${file.name}”. Choose Replace all or Merge.`);
  };
  reader.onerror = () => setImportMsg('err', 'Could not read file.');
  reader.readAsText(file);
}

function onFactoryReset(): void {
  if (!window.confirm('Remove all UI profiles and reset to the default profile?')) return;
  phiAppConfig.resetToFactoryDefaults();
  importText.value = '';
  setImportMsg('ok', 'Restored factory default profile.');
  syncLabelDraft();
}

const compactHeader = computed({
  get: () => phiAppConfig.activeProfile.ui.compactHeader === true,
  set: (v: boolean) => phiAppConfig.updateActiveProfile({ ui: { compactHeader: v } }),
});

const showFooterConnection = computed({
  get: () => phiAppConfig.activeProfile.ui.showFooterConnection !== false,
  set: (v: boolean) => phiAppConfig.updateActiveProfile({ ui: { showFooterConnection: v } }),
});
</script>

<template>
  <div class="settings-profiles-panel">
    <h2 class="h5 mb-3">
      <i class="bi bi-sliders me-2" aria-hidden="true" />
      UI profiles
    </h2>
    <p class="text-secondary small mb-3">
      Named configurations stored in this browser (<code class="text-info">localStorage</code>). Each profile can
      hide main menu entries and adjust simple layout flags. Exports include a
      <strong>schema version</strong> so newer Phi² builds can detect incompatible files.
    </p>

    <div class="card border shadow-sm mb-4">
      <div class="card-header">Active profile</div>
      <div class="card-body">
        <div class="row g-3 align-items-end">
          <div class="col-md-6">
            <label class="form-label" for="phi2-profile-pick">Profile</label>
            <select id="phi2-profile-pick" v-model="activeId" class="form-select">
              <option v-for="p in phiAppConfig.bundle.profiles" :key="p.id" :value="p.id">{{ p.label }}</option>
            </select>
          </div>
          <div class="col-md-6">
            <label class="form-label" for="phi2-profile-label">Display name</label>
            <div class="input-group">
              <input id="phi2-profile-label" v-model="profileLabelDraft" type="text" class="form-control" />
              <button type="button" class="btn btn-outline-primary" @click="applyLabel">Apply</button>
            </div>
          </div>
        </div>
        <div class="d-flex flex-wrap gap-2 mt-3">
          <button type="button" class="btn btn-outline-secondary btn-sm" @click="onNewProfile">New profile</button>
          <button type="button" class="btn btn-outline-secondary btn-sm" @click="onDuplicate">Duplicate</button>
          <button
            type="button"
            class="btn btn-outline-danger btn-sm"
            :disabled="phiAppConfig.bundle.profiles.length <= 1"
            @click="onDelete"
          >
            Delete
          </button>
        </div>
      </div>
    </div>

    <div class="card border shadow-sm mb-4">
      <div class="card-header">Main menu</div>
      <div class="card-body">
        <p class="small text-secondary mb-2">Uncheck to hide a top-nav item (the route still works if opened directly).</p>
        <div class="row row-cols-2 row-cols-md-4 g-2">
          <div v-for="item in PHI_MAIN_NAV_ITEMS" :key="item.id" class="col">
            <div class="form-check">
              <input
                :id="`phi2-nav-${item.id}`"
                class="form-check-input"
                type="checkbox"
                :checked="navShown(item.routeName)"
                @change="setNavShown(item.routeName, ($event.target as HTMLInputElement).checked)"
              />
              <label class="form-check-label" :for="`phi2-nav-${item.id}`">{{ item.label }}</label>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="card border shadow-sm mb-4">
      <div class="card-header">Layout</div>
      <div class="card-body">
        <div class="form-check mb-2">
          <input id="phi2-compact-header" v-model="compactHeader" class="form-check-input" type="checkbox" />
          <label class="form-check-label" for="phi2-compact-header">Compact header (less vertical padding)</label>
        </div>
        <div class="form-check">
          <input id="phi2-footer-conn" v-model="showFooterConnection" class="form-check-input" type="checkbox" />
          <label class="form-check-label" for="phi2-footer-conn">Show connection status in the footer</label>
        </div>
      </div>
    </div>

    <div class="card border shadow-sm mb-4">
      <div class="card-header">Import / export</div>
      <div class="card-body">
        <p class="small text-secondary mb-2">
          Supported profile schema in this build: <strong>{{ phiAppConfig.supportedProfileSchemaVersion }}</strong>
          (exports may carry an older schema and will be upgraded on import when possible).
        </p>
        <textarea
          v-model="importText"
          class="form-control font-monospace small mb-2"
          rows="6"
          placeholder="Paste exported JSON here…"
          spellcheck="false"
        />
        <div class="d-flex flex-wrap gap-2 mb-2">
          <button type="button" class="btn btn-primary btn-sm" @click="downloadExport">
            <i class="bi bi-download me-1" aria-hidden="true" />
            Export all profiles
          </button>
          <button type="button" class="btn btn-outline-secondary btn-sm" @click="onPickFile">
            <i class="bi bi-file-earmark-arrow-up me-1" aria-hidden="true" />
            Load file…
          </button>
          <input ref="fileInputRef" type="file" accept="application/json,.json" class="d-none" @change="onFileChange" />
        </div>
        <div class="d-flex flex-wrap gap-2 mb-2">
          <button type="button" class="btn btn-warning btn-sm" @click="doImport('replace-all')">Replace all profiles</button>
          <button type="button" class="btn btn-outline-warning btn-sm" @click="doImport('merge')">Merge profiles</button>
        </div>
        <button type="button" class="btn btn-outline-danger btn-sm" @click="onFactoryReset">Reset to factory defaults</button>
        <p
          v-if="importMessage"
          class="small mb-0 mt-2"
          :class="importKind === 'err' ? 'text-danger' : importKind === 'ok' ? 'text-success' : 'text-secondary'"
        >
          {{ importMessage }}
        </p>
      </div>
    </div>
  </div>
</template>
