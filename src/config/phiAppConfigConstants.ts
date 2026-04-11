/**
 * Increments when the **profile** JSON shape changes in a breaking way.
 * Older exports are migrated upward when {@code PHI_APP_CONFIG_SCHEMA_VERSION} allows it.
 */
export const PHI_APP_CONFIG_SCHEMA_VERSION = 2 as const;

/**
 * Increments when the **localStorage bundle** wrapper (keys, nesting) changes.
 */
export const PHI_APP_CONFIG_STORAGE_SCHEMA_VERSION = 1 as const;

/**
 * Increments when the **import/export file** envelope changes.
 */
export const PHI_APP_CONFIG_EXPORT_FORMAT_VERSION = 1 as const;

export const PHI_APP_CONFIG_LOCAL_STORAGE_KEY = 'phi2-app-config-bundle';

/** Main nav entries (route {@code name} on {@link RouterLink} targets). */
export const PHI_MAIN_NAV_ITEMS = [
  { id: 'home', routeName: 'home', label: 'Home' },
  { id: 'aircraft', routeName: 'aircraft-overview', label: 'Aircraft' },
  { id: 'environment', routeName: 'environment-datetime', label: 'Environment' },
  { id: 'map', routeName: 'map', label: 'Map' },
  { id: 'tools', routeName: 'tools', label: 'Tools' },
  { id: 'simulator', routeName: 'simulator-overview', label: 'Simulator' },
  { id: 'help', routeName: 'help', label: 'Help' },
  { id: 'settings', routeName: 'settings', label: 'Settings' },
] as const;

export type PhiMainNavId = (typeof PHI_MAIN_NAV_ITEMS)[number]['id'];
