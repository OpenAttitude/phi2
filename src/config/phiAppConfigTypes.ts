import type { PhiAppProfileMap } from '@/config/phiMapProfileTypes';

/**
 * UI toggles for a single named configuration (profile).
 * Add fields over time; bump {@code PHI_APP_CONFIG_SCHEMA_VERSION} when removing/renaming.
 */
export type PhiAppProfileUi = {
  /** Main-nav {@link RouteRecordRaw.name} values to omit from the header (routes stay addressable). */
  hiddenNavRouteNames: string[];
  /** Example layout flag: tighter header padding. */
  compactHeader?: boolean;
  /** Show connection badge block in the footer (default true). */
  showFooterConnection?: boolean;
  /** MapLibre style fragments (sources/layers) — see {@link PhiAppProfileMap}. */
  map?: PhiAppProfileMap;
};

/**
 * Forward-compatible bag for future features (panel visibility, etc.).
 */
export type PhiAppProfileExtensions = Record<string, unknown>;

export type PhiAppProfile = {
  id: string;
  label: string;
  /** Must match a supported schema; see {@code PHI_APP_CONFIG_SCHEMA_VERSION}. */
  schemaVersion: number;
  ui: PhiAppProfileUi;
  extensions?: PhiAppProfileExtensions;
};

export type PhiAppConfigBundle = {
  storageSchemaVersion: number;
  activeProfileId: string;
  profiles: PhiAppProfile[];
};

/** File envelope written by Export. */
export type PhiAppConfigExportFile = {
  phi2AppConfigExport: true;
  exportFormatVersion: number;
  exportedAt: string;
  /** Highest profile {@code schemaVersion} contained in this file. */
  profileSchemaVersion: number;
  bundle: PhiAppConfigBundle;
};
