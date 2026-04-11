import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';

import {
  PHI_APP_CONFIG_LOCAL_STORAGE_KEY,
  PHI_APP_CONFIG_SCHEMA_VERSION,
} from '@/config/phiAppConfigConstants';
import {
  buildExportFile,
  checkExportBundleCompatibility,
  createDefaultBundle,
  createDefaultProfile,
  migrateProfile,
  migrateStoredBundle,
  parseExportFileJson,
} from '@/config/phiAppConfigMigration';
import type { PhiAppConfigBundle, PhiAppProfile, PhiAppProfileUi } from '@/config/phiAppConfigTypes';

function loadBundleFromStorage(): PhiAppConfigBundle {
  try {
    const raw = localStorage.getItem(PHI_APP_CONFIG_LOCAL_STORAGE_KEY);
    if (!raw) return createDefaultBundle();
    return migrateStoredBundle(JSON.parse(raw) as unknown);
  } catch {
    return createDefaultBundle();
  }
}

function newProfileId(): string {
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export const usePhiAppConfigStore = defineStore('phi-app-config', () => {
  const bundle = ref<PhiAppConfigBundle>(loadBundleFromStorage());

  watch(
    bundle,
    (b) => {
      try {
        localStorage.setItem(PHI_APP_CONFIG_LOCAL_STORAGE_KEY, JSON.stringify(b));
      } catch (e) {
        console.warn('[phi2-config] Failed to persist bundle', e);
      }
    },
    { deep: true },
  );

  const activeProfile = computed<PhiAppProfile>(() => {
    const b = bundle.value;
    const p = b.profiles.find((x) => x.id === b.activeProfileId);
    return p ?? b.profiles[0] ?? createDefaultProfile('Default');
  });

  function isNavRouteVisible(routeName: string): boolean {
    const hidden = activeProfile.value.ui.hiddenNavRouteNames ?? [];
    return !hidden.includes(routeName);
  }

  const showFooterConnection = computed(
    () => activeProfile.value.ui.showFooterConnection !== false,
  );

  const compactHeader = computed(() => activeProfile.value.ui.compactHeader === true);

  function setActiveProfileId(id: string): void {
    if (bundle.value.profiles.some((p) => p.id === id)) {
      bundle.value.activeProfileId = id;
    }
  }

  function addProfile(label: string): void {
    const p = createDefaultProfile(label.trim() || 'New profile');
    bundle.value.profiles.push(p);
    bundle.value.activeProfileId = p.id;
  }

  function duplicateActiveProfile(): void {
    const src = activeProfile.value;
    const copy: PhiAppProfile = {
      ...src,
      id: newProfileId(),
      label: `${src.label} (copy)`,
      ui: structuredClone(src.ui),
      extensions: src.extensions ? { ...src.extensions } : {},
    };
    bundle.value.profiles.push(copy);
    bundle.value.activeProfileId = copy.id;
  }

  function deleteProfile(id: string): void {
    const b = bundle.value;
    if (b.profiles.length <= 1) return;
    const idx = b.profiles.findIndex((p) => p.id === id);
    if (idx < 0) return;
    b.profiles.splice(idx, 1);
    if (b.activeProfileId === id) {
      b.activeProfileId = b.profiles[0].id;
    }
  }

  function updateActiveProfile(
    patch: Partial<Pick<PhiAppProfile, 'label' | 'extensions'>> & { ui?: Partial<PhiAppProfileUi> },
  ): void {
    const id = bundle.value.activeProfileId;
    const p = bundle.value.profiles.find((x) => x.id === id);
    if (!p) return;
    if (typeof patch.label === 'string' && patch.label.trim()) p.label = patch.label.trim();
    if (patch.ui) {
      p.ui = { ...p.ui, ...patch.ui };
    }
    if (patch.extensions !== undefined) p.extensions = patch.extensions;
    p.schemaVersion = PHI_APP_CONFIG_SCHEMA_VERSION;
  }

  function exportBundleJsonPretty(): string {
    const file = buildExportFile(bundle.value);
    return JSON.stringify(file, null, 2);
  }

  function importFromExportJson(
    text: string,
    mode: 'replace-all' | 'merge',
  ): { ok: true; warnings: string[] } | { ok: false; error: string } {
    const parsed = parseExportFileJson(text);
    if (!parsed.ok) return { ok: false, error: parsed.error };

    const compat = checkExportBundleCompatibility(parsed.file);
    const warnings = [...compat.warnings];
    if (!compat.ok) return { ok: false, error: compat.errors.join(' ') };

    const incoming = parsed.file.bundle;

    if (mode === 'replace-all') {
      bundle.value = migrateStoredBundle(incoming);
      return { ok: true, warnings };
    }

    const existingIds = new Set(bundle.value.profiles.map((p) => p.id));
    for (const p of incoming.profiles) {
      let migrated: PhiAppProfile;
      try {
        migrated = migrateProfile(p);
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : String(e) };
      }
      let toAdd = migrated;
      if (existingIds.has(migrated.id)) {
        toAdd = { ...migrated, id: newProfileId(), label: `${migrated.label} (imported)` };
      }
      existingIds.add(toAdd.id);
      bundle.value.profiles.push(toAdd);
    }
    return { ok: true, warnings };
  }

  function resetToFactoryDefaults(): void {
    bundle.value = createDefaultBundle();
  }

  return {
    bundle,
    activeProfile,
    isNavRouteVisible,
    showFooterConnection,
    compactHeader,
    setActiveProfileId,
    addProfile,
    duplicateActiveProfile,
    deleteProfile,
    updateActiveProfile,
    exportBundleJsonPretty,
    importFromExportJson,
    resetToFactoryDefaults,
    /** For diagnostics / future UI. */
    supportedProfileSchemaVersion: PHI_APP_CONFIG_SCHEMA_VERSION,
  };
});
