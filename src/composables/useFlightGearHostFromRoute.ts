import { useFlightGearPanelPropertiesStore } from '@openattitude/core';
import { computed, watch, type MaybeRefOrGetter, toValue } from 'vue';

/**
 * Keeps `@openattitude/core` Pinia host in sync with a reactive fgfs endpoint (e.g. from route query).
 * Same contract as the Seneca II panel: hostname or `host:port`, no `ws://` prefix.
 */
export function useFlightGearHostFromRoute(fgfs: MaybeRefOrGetter<string | undefined>) {
  const flightGearPanelPropertiesStore = useFlightGearPanelPropertiesStore();
  const host = computed(() => flightGearPanelPropertiesStore.host);
  const isConnected = computed(() => flightGearPanelPropertiesStore.isConnected);

  watch(
    () => toValue(fgfs)?.trim() ?? '',
    (endpoint) => {
      flightGearPanelPropertiesStore.host = endpoint;
    },
    { immediate: true },
  );

  return { flightGearPanelPropertiesStore, host, isConnected };
}
