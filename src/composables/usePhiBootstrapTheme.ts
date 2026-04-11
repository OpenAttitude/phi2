import { useDark } from '@vueuse/core';

/**
 * Persists Bootstrap 5 color mode on `<html data-bs-theme="dark|light">` for Phi2 chrome and components.
 */
export function usePhiBootstrapTheme() {
  return useDark({
    storageKey: 'phi2-theme',
    selector: 'html',
    attribute: 'data-bs-theme',
    valueDark: 'dark',
    valueLight: 'light',
    /** Match the original Phi2 shell default when no preference is stored yet. */
    initialValue: 'dark',
  });
}
