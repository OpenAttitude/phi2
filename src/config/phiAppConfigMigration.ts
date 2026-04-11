import {
  PHI_APP_CONFIG_EXPORT_FORMAT_VERSION,
  PHI_APP_CONFIG_SCHEMA_VERSION,
  PHI_APP_CONFIG_STORAGE_SCHEMA_VERSION,
} from './phiAppConfigConstants';
import { migrateMapConfig } from '@/config/phiMapProfileMigration';
import type { PhiAppConfigBundle, PhiAppConfigExportFile, PhiAppProfile, PhiAppProfileUi } from './phiAppConfigTypes';

export type CompatibilityResult = {
  ok: boolean;
  /** Human-readable issues (hard failures). */
  errors: string[];
  /** Non-fatal notes (e.g. upgraded older schema). */
  warnings: string[];
};

function newProfileId(): string {
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function defaultProfileUi(): PhiAppProfileUi {
  return {
    hiddenNavRouteNames: [],
    compactHeader: false,
    showFooterConnection: true,
  };
}

export function createDefaultProfile(label = 'Default'): PhiAppProfile {
  const id = newProfileId();
  return {
    id,
    label,
    schemaVersion: PHI_APP_CONFIG_SCHEMA_VERSION,
    ui: defaultProfileUi(),
    extensions: {},
  };
}

export function createDefaultBundle(): PhiAppConfigBundle {
  const p = createDefaultProfile('Default');
  return {
    storageSchemaVersion: PHI_APP_CONFIG_STORAGE_SCHEMA_VERSION,
    activeProfileId: p.id,
    profiles: [p],
  };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * True if this app build can load the profile schema in the export (no unknown future fields required).
 */
export function isProfileSchemaSupported(profileSchemaVersion: number): boolean {
  return (
    Number.isFinite(profileSchemaVersion) &&
    profileSchemaVersion >= 1 &&
    profileSchemaVersion <= PHI_APP_CONFIG_SCHEMA_VERSION
  );
}

/**
 * True if the export file envelope is understood by this build.
 */
export function isExportFormatSupported(exportFormatVersion: number): boolean {
  return (
    Number.isFinite(exportFormatVersion) &&
    exportFormatVersion >= 1 &&
    exportFormatVersion <= PHI_APP_CONFIG_EXPORT_FORMAT_VERSION
  );
}

/**
 * Check whether an exported JSON file can be imported (format + profile schema ceiling).
 */
export function checkExportBundleCompatibility(file: PhiAppConfigExportFile): CompatibilityResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!isExportFormatSupported(file.exportFormatVersion)) {
    errors.push(
      `Export format version ${file.exportFormatVersion} is not supported (this build supports up to ${PHI_APP_CONFIG_EXPORT_FORMAT_VERSION}).`,
    );
  }

  if (!isProfileSchemaSupported(file.profileSchemaVersion)) {
    errors.push(
      `Profile schema ${file.profileSchemaVersion} is newer than this Phi² build (${PHI_APP_CONFIG_SCHEMA_VERSION}). Update Phi² to import this file.`,
    );
  } else if (file.profileSchemaVersion < PHI_APP_CONFIG_SCHEMA_VERSION) {
    warnings.push(
      `Export uses profile schema ${file.profileSchemaVersion}; it will be upgraded to ${PHI_APP_CONFIG_SCHEMA_VERSION} on import.`,
    );
  }

  return { ok: errors.length === 0, errors, warnings };
}

function migrateUi(raw: unknown): PhiAppProfileUi {
  const base = defaultProfileUi();
  if (!isRecord(raw)) return base;
  const hidden = raw.hiddenNavRouteNames ?? raw.hiddenNavRoutes;
  if (Array.isArray(hidden)) {
    base.hiddenNavRouteNames = hidden
      .filter((x): x is string => typeof x === 'string')
      .map((x) => (x === 'aircraft' ? 'aircraft-overview' : x));
    base.hiddenNavRouteNames = [...new Set(base.hiddenNavRouteNames)];
  }
  if (typeof raw.compactHeader === 'boolean') base.compactHeader = raw.compactHeader;
  if (typeof raw.showFooterConnection === 'boolean') base.showFooterConnection = raw.showFooterConnection;
  const map = migrateMapConfig(raw.map);
  if (map !== undefined) base.map = map;
  return base;
}

/**
 * Normalise / upgrade a single profile object to the current {@link PHI_APP_CONFIG_SCHEMA_VERSION}.
 */
export function migrateProfile(raw: unknown, fallbackLabel = 'Imported'): PhiAppProfile {
  if (!isRecord(raw)) {
    const p = createDefaultProfile(fallbackLabel);
    p.schemaVersion = PHI_APP_CONFIG_SCHEMA_VERSION;
    return p;
  }

  let schemaVersion = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 1;
  if (schemaVersion < 1) schemaVersion = 1;
  if (schemaVersion > PHI_APP_CONFIG_SCHEMA_VERSION) {
    throw new Error(
      `Profile schema ${schemaVersion} is newer than this build (${PHI_APP_CONFIG_SCHEMA_VERSION}).`,
    );
  }

  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : newProfileId();
  const label = typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim() : fallbackLabel;
  const ui = migrateUi(raw.ui);
  const extensions = isRecord(raw.extensions) ? { ...raw.extensions } : {};

  return {
    id,
    label,
    schemaVersion: PHI_APP_CONFIG_SCHEMA_VERSION,
    ui,
    extensions,
  };
}

export function migrateStoredBundle(raw: unknown): PhiAppConfigBundle {
  if (!isRecord(raw)) return createDefaultBundle();

  const storageVersion =
    typeof raw.storageSchemaVersion === 'number' ? raw.storageSchemaVersion : PHI_APP_CONFIG_STORAGE_SCHEMA_VERSION;

  if (storageVersion > PHI_APP_CONFIG_STORAGE_SCHEMA_VERSION) {
    console.warn(
      `[phi2-config] Storage schema ${storageVersion} > ${PHI_APP_CONFIG_STORAGE_SCHEMA_VERSION}; using defaults.`,
    );
    return createDefaultBundle();
  }

  const profilesRaw = raw.profiles;
  if (!Array.isArray(profilesRaw) || profilesRaw.length === 0) {
    return createDefaultBundle();
  }

  const profiles: PhiAppProfile[] = [];
  for (const pr of profilesRaw) {
    try {
      profiles.push(migrateProfile(pr));
    } catch {
      /* skip invalid profile entries */
    }
  }
  if (profiles.length === 0) {
    return createDefaultBundle();
  }
  let activeProfileId =
    typeof raw.activeProfileId === 'string' && raw.activeProfileId.trim()
      ? raw.activeProfileId.trim()
      : profiles[0].id;

  if (!profiles.some((p) => p.id === activeProfileId)) {
    activeProfileId = profiles[0].id;
  }

  return {
    storageSchemaVersion: PHI_APP_CONFIG_STORAGE_SCHEMA_VERSION,
    activeProfileId,
    profiles,
  };
}

export function parseExportFileJson(text: string): { ok: true; file: PhiAppConfigExportFile } | { ok: false; error: string } {
  try {
    const data = JSON.parse(text) as unknown;
    if (!isRecord(data) || data.phi2AppConfigExport !== true) {
      return { ok: false, error: 'Not a Phi² app configuration export (missing phi2AppConfigExport flag).' };
    }
    const exportFormatVersion = data.exportFormatVersion;
    const profileSchemaVersion = data.profileSchemaVersion;
    const bundle = data.bundle;
    if (typeof exportFormatVersion !== 'number' || typeof profileSchemaVersion !== 'number' || !isRecord(bundle)) {
      return { ok: false, error: 'Invalid export file structure.' };
    }
    const file: PhiAppConfigExportFile = {
      phi2AppConfigExport: true,
      exportFormatVersion,
      exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : new Date().toISOString(),
      profileSchemaVersion,
      bundle: migrateStoredBundle(bundle),
    };
    return { ok: true, file };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export function buildExportFile(bundle: PhiAppConfigBundle): PhiAppConfigExportFile {
  const profileSchemaVersion = Math.max(
    PHI_APP_CONFIG_SCHEMA_VERSION,
    ...bundle.profiles.map((p) => (typeof p.schemaVersion === 'number' ? p.schemaVersion : 1)),
  );
  return {
    phi2AppConfigExport: true,
    exportFormatVersion: PHI_APP_CONFIG_EXPORT_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    profileSchemaVersion,
    bundle: {
      ...bundle,
      storageSchemaVersion: PHI_APP_CONFIG_STORAGE_SCHEMA_VERSION,
    },
  };
}
