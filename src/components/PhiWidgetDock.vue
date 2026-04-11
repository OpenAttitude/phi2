<script setup lang="ts">
import { usePhiWidgetDockStore } from '@/stores/phiWidgetDockStore';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';

const store = usePhiWidgetDockStore();

const isWide = ref(true);
const mobileOpen = ref(false);

const dockShown = computed(() => store.dockVisible);

let mq: MediaQueryList | null = null;
function syncMq(): void {
  if (!mq) return;
  isWide.value = mq.matches;
  if (mq.matches) mobileOpen.value = false;
}

onMounted(() => {
  mq = window.matchMedia('(min-width: 992px)');
  mq.addEventListener('change', syncMq);
  syncMq();
});

onUnmounted(() => {
  mq?.removeEventListener('change', syncMq);
});

watch(isWide, (wide) => {
  if (wide) mobileOpen.value = false;
});

watch(dockShown, (shown) => {
  if (!shown) mobileOpen.value = false;
});

function toggleMobile(): void {
  mobileOpen.value = !mobileOpen.value;
}
</script>

<template>
  <div class="phi2-widget-dock-host" :class="{ 'phi2-widget-dock-host--wide': isWide }">
    <button
      v-if="!isWide && dockShown"
      type="button"
      class="phi2-widget-tab btn position-fixed border-0 shadow-sm"
      :class="{ 'phi2-widget-tab--open': mobileOpen }"
      aria-controls="phi2-widget-dock-panel"
      :aria-expanded="mobileOpen"
      @click="toggleMobile"
    >
      <span class="phi2-widget-tab__burger" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span class="visually-hidden">Widgets</span>
    </button>

    <div
      v-if="!isWide && dockShown && mobileOpen"
      class="phi2-widget-backdrop"
      aria-hidden="true"
      @click="mobileOpen = false"
    />

    <div
      class="phi2-widget-rail"
      :class="{
        'phi2-widget-rail--desktop': isWide,
        'phi2-widget-rail--collapsed': isWide && !dockShown,
      }"
    >
      <div class="phi2-widget-rail-inner">
        <aside
          id="phi2-widget-dock-panel"
          class="phi2-widget-dock"
          :class="{
            'phi2-widget-dock--inline': isWide,
            'phi2-widget-dock--overlay': !isWide,
            'phi2-widget-dock--overlay-open': !isWide && mobileOpen,
          }"
          aria-label="Widgets"
        >
          <div
            class="phi2-widget-dock__header border-bottom border-secondary small fw-semibold d-flex align-items-center justify-content-between gap-2 flex-shrink-0"
          >
            <span>Widgets</span>
            <button
              v-if="!isWide"
              type="button"
              class="btn-close"
              aria-label="Close widgets"
              @click="mobileOpen = false"
            />
          </div>
          <div class="phi2-widget-dock__body flex-grow-1 min-h-0">
            <p v-if="store.sortedEntries.length === 0" class="text-secondary small px-3 py-3 mb-0">
              No widgets on this page. Views can register docked widgets while they are mounted.
            </p>
            <div
              v-for="w in store.sortedEntries"
              :key="w.id"
              class="phi2-widget-slot border-bottom border-secondary"
            >
              <component :is="w.component" v-bind="w.props || {}" />
            </div>
          </div>
        </aside>
      </div>
    </div>
  </div>
</template>

<style scoped>
.phi2-widget-dock-host {
  flex: 0 0 0;
  width: 0;
  min-width: 0;
  min-height: 0;
  align-self: stretch;
  overflow: visible;
  position: relative;
}

.phi2-widget-dock-host--wide {
  flex: 0 0 auto;
  width: auto;
  min-width: 0;
  overflow: hidden;
}

.phi2-widget-rail {
  height: 100%;
}

.phi2-widget-rail--desktop {
  --phi2-widget-dock-width: 240px;
  max-width: var(--phi2-widget-dock-width);
  overflow: hidden;
  transition: max-width 0.32s cubic-bezier(0.4, 0, 0.2, 1);
}

.phi2-widget-rail--desktop.phi2-widget-rail--collapsed {
  max-width: 0;
  pointer-events: none;
}

.phi2-widget-rail-inner {
  height: 100%;
  min-height: 0;
}

.phi2-widget-rail--desktop .phi2-widget-rail-inner {
  width: var(--phi2-widget-dock-width, 240px);
  transform: translateX(0);
  transition: transform 0.32s cubic-bezier(0.4, 0, 0.2, 1);
}

.phi2-widget-rail--desktop.phi2-widget-rail--collapsed .phi2-widget-rail-inner {
  transform: translateX(100%);
}

.phi2-widget-dock {
  --phi2-widget-dock-width: 240px;
  display: flex;
  flex-direction: column;
  background-color: var(--bs-body-bg);
  height: 100%;
  min-height: 0;
}

.phi2-widget-dock--inline {
  width: var(--phi2-widget-dock-width);
  min-height: 0;
  border-left: 1px solid var(--bs-border-color-translucent);
  box-shadow: -2px 0 8px rgba(0, 0, 0, 0.06);
}

.phi2-widget-dock__header {
  padding: 0.5rem 0.75rem;
  background: linear-gradient(180deg, var(--phi2-widget-dock-header-top, rgba(255, 255, 255, 0.04)) 0%, transparent 100%);
}

html[data-bs-theme='light'] .phi2-widget-dock__header {
  --phi2-widget-dock-header-top: rgba(0, 0, 0, 0.03);
}

.phi2-widget-dock__body {
  overflow-y: auto;
  overflow-x: hidden;
}

.phi2-widget-dock--overlay {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(var(--phi2-widget-dock-width), 100vw);
  z-index: 1040;
  border-left: 1px solid var(--bs-border-color-translucent);
  box-shadow: -4px 0 16px rgba(0, 0, 0, 0.2);
  transform: translateX(100%);
  transition: transform 0.28s cubic-bezier(0.4, 0, 0.2, 1);
}

.phi2-widget-dock--overlay.phi2-widget-dock--overlay-open {
  transform: translateX(0);
}

.phi2-widget-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1038;
  background: rgba(0, 0, 0, 0.4);
  animation: phi2-widget-backdrop-in 0.22s ease forwards;
}

@keyframes phi2-widget-backdrop-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.phi2-widget-tab {
  top: 6.5rem;
  right: 0;
  z-index: 1039;
  width: 2.1rem;
  padding: 0.5rem 0.25rem;
  border-radius: 0.35rem 0 0 0.35rem;
  background: #fff176;
  color: #000;
  animation: phi2-widget-tab-in 0.22s ease forwards;
}

@keyframes phi2-widget-tab-in {
  from {
    opacity: 0;
    transform: translateX(8px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

.phi2-widget-tab--open {
  right: min(240px, 100vw);
  transition: right 0.28s cubic-bezier(0.4, 0, 0.2, 1);
}

.phi2-widget-tab__burger {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 4px;
  width: 100%;
  pointer-events: none;
}

.phi2-widget-tab__burger span {
  display: block;
  width: 70%;
  height: 2px;
  background: #000;
  border-radius: 1px;
}

.phi2-widget-slot:last-child {
  border-bottom: none !important;
}
</style>
