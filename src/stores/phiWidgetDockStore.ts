import { defineStore } from 'pinia';
import { computed, markRaw, ref, shallowRef, watch } from 'vue';
import type { Component } from 'vue';

const DOCK_VISIBLE_STORAGE_KEY = 'phi2-widget-dock-visible';

function loadDockVisiblePreference(): boolean {
  try {
    const raw = localStorage.getItem(DOCK_VISIBLE_STORAGE_KEY);
    if (raw === '0') return false;
    if (raw === '1') return true;
  } catch {
    /* ignore */
  }
  return true;
}

export type PhiWidgetDockEntry = {
  id: string;
  /** Lower sorts first. */
  order: number;
  component: Component;
  props?: Record<string, unknown>;
};

export const usePhiWidgetDockStore = defineStore('phi-widget-dock', () => {
  const entries = shallowRef<PhiWidgetDockEntry[]>([]);
  const dockVisible = ref(loadDockVisiblePreference());

  watch(dockVisible, (v) => {
    try {
      localStorage.setItem(DOCK_VISIBLE_STORAGE_KEY, v ? '1' : '0');
    } catch {
      /* ignore */
    }
  });

  function setDockVisible(v: boolean): void {
    dockVisible.value = v;
  }

  function toggleDockVisible(): void {
    dockVisible.value = !dockVisible.value;
  }

  const sortedEntries = computed(() =>
    [...entries.value].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)),
  );

  function register(entry: Omit<PhiWidgetDockEntry, 'component'> & { component: Component }): void {
    const next: PhiWidgetDockEntry = {
      ...entry,
      component: markRaw(entry.component),
    };
    const list = entries.value.filter((e) => e.id !== next.id);
    list.push(next);
    entries.value = list;
  }

  function unregister(id: string): void {
    entries.value = entries.value.filter((e) => e.id !== id);
  }

  function clear(): void {
    entries.value = [];
  }

  return {
    entries,
    dockVisible,
    sortedEntries,
    setDockVisible,
    toggleDockVisible,
    register,
    unregister,
    clear,
  };
});
