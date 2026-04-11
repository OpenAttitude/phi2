<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import { useFlightGearHostFromRoute } from '@/composables/useFlightGearHostFromRoute';
import { usePhiBootstrapTheme } from '@/composables/usePhiBootstrapTheme';
import PhiWidgetDock from '@/components/PhiWidgetDock.vue';
import { usePhiAppConfigStore } from '@/stores/phiAppConfigStore';
import { usePhiWidgetDockStore } from '@/stores/phiWidgetDockStore';
import { fgfsHostFromQuery } from '@/utils/fgfsFromRoute';

const route = useRoute();
const isDark = usePhiBootstrapTheme();
const phiAppConfig = usePhiAppConfigStore();
const phiWidgetDock = usePhiWidgetDockStore();

function setTheme(dark: boolean) {
  isDark.value = dark;
}

const linkQuery = computed(() => ({ ...route.query }));
const year = new Date().getFullYear();

const fgfsFromRoute = computed(() => fgfsHostFromQuery(route.query.fgfs));

const { host, isConnected } = useFlightGearHostFromRoute(fgfsFromRoute);

const connectionLabel = computed(() => {
  if (!host.value.trim()) {
    return 'No PropertyListener host';
  }
  if (isConnected.value) {
    return `Connected · ${host.value}`;
  }
  return `Not connected · ${host.value}`;
});

const connectionBadgeClass = computed(() => {
  if (!host.value.trim()) return 'text-bg-secondary';
  return isConnected.value ? 'text-bg-success' : 'text-bg-warning';
});
</script>

<template>
  <div class="phi2-app d-flex flex-column overflow-hidden">
    <header
      class="phi2-header border-bottom border-secondary shadow-sm flex-shrink-0"
      :class="{ 'phi2-header-compact': phiAppConfig.compactHeader }"
    >
      <div class="container-fluid py-2 px-3">
        <div class="d-flex flex-wrap align-items-center gap-3">
          <RouterLink
            class="phi2-brand d-flex align-items-center gap-2 text-decoration-none flex-shrink-0"
            :to="{ name: 'home', query: linkQuery }"
          >
            <img
              class="phi2-logo"
              src="/images/FI_logo.svg"
              width="44"
              height="44"
              alt="Phi (FI)"
            />
            <span class="d-flex flex-column lh-sm">
              <span class="fw-semibold">Phi<sup>2</sup></span>
              <span class="small text-secondary">The FlightGear UI</span>
            </span>
          </RouterLink>

          <nav class="phi2-main-nav ms-lg-auto" aria-label="Main">
            <ul class="nav flex-wrap align-items-center gap-1 mb-0">
              <li v-if="phiAppConfig.isNavRouteVisible('home')" class="nav-item">
                <RouterLink class="nav-link py-2 px-3" :to="{ name: 'home', query: linkQuery }">Home</RouterLink>
              </li>
              <li v-if="phiAppConfig.isNavRouteVisible('aircraft-overview')" class="nav-item">
                <RouterLink
                  class="nav-link py-2 px-3"
                  :class="{ active: route.path.startsWith('/aircraft') }"
                  :to="{ name: 'aircraft-overview', query: linkQuery }"
                >
                  Aircraft
                </RouterLink>
              </li>
              <li v-if="phiAppConfig.isNavRouteVisible('environment-datetime')" class="nav-item">
                <RouterLink
                  class="nav-link py-2 px-3"
                  :class="{ active: route.path.startsWith('/environment') }"
                  :to="{ name: 'environment-datetime', query: linkQuery }"
                >
                  Environment
                </RouterLink>
              </li>
              <li v-if="phiAppConfig.isNavRouteVisible('map')" class="nav-item">
                <RouterLink class="nav-link py-2 px-3" :to="{ name: 'map', query: linkQuery }">Map</RouterLink>
              </li>
              <li v-if="phiAppConfig.isNavRouteVisible('tools')" class="nav-item">
                <RouterLink class="nav-link py-2 px-3" :to="{ name: 'tools', query: linkQuery }">Tools</RouterLink>
              </li>
              <li v-if="phiAppConfig.isNavRouteVisible('simulator-overview')" class="nav-item">
                <RouterLink
                  class="nav-link py-2 px-3"
                  :class="{ active: route.path.startsWith('/simulator') }"
                  :to="{ name: 'simulator-overview', query: linkQuery }"
                >
                  Simulator
                </RouterLink>
              </li>
              <li v-if="phiAppConfig.isNavRouteVisible('help')" class="nav-item">
                <RouterLink class="nav-link py-2 px-3" :to="{ name: 'help', query: linkQuery }">Help</RouterLink>
              </li>
              <li v-if="phiAppConfig.isNavRouteVisible('settings')" class="nav-item">
                <RouterLink class="nav-link py-2 px-3" :to="{ name: 'settings', query: linkQuery }">
                  <i class="bi bi-gear-fill me-1" aria-hidden="true" />
                  Settings
                </RouterLink>
              </li>
              <li class="nav-item align-self-center ms-lg-2 pt-1 pt-lg-0">
                <button
                  type="button"
                  class="btn btn-sm btn-outline-secondary"
                  :title="phiWidgetDock.dockVisible ? 'Hide widget panel' : 'Show widget panel'"
                  :aria-pressed="phiWidgetDock.dockVisible"
                  @click="phiWidgetDock.toggleDockVisible()"
                >
                  <i
                    :class="phiWidgetDock.dockVisible ? 'bi bi-layout-sidebar-inset-reverse' : 'bi bi-layout-sidebar'"
                    aria-hidden="true"
                  />
                  <span class="visually-hidden">
                    {{ phiWidgetDock.dockVisible ? 'Hide widget panel' : 'Show widget panel' }}
                  </span>
                </button>
              </li>
              <li class="nav-item align-self-center pt-1 pt-lg-0">
                <div class="btn-group btn-group-sm" role="group" aria-label="Color theme">
                  <button
                    type="button"
                    class="btn"
                    :class="isDark ? 'btn-primary' : 'btn-outline-secondary'"
                    title="Dark theme"
                    :aria-pressed="isDark"
                    @click="setTheme(true)"
                  >
                    <i class="bi bi-moon-stars-fill" aria-hidden="true" />
                    <span class="visually-hidden">Dark theme</span>
                  </button>
                  <button
                    type="button"
                    class="btn"
                    :class="!isDark ? 'btn-primary' : 'btn-outline-secondary'"
                    title="Light theme"
                    :aria-pressed="!isDark"
                    @click="setTheme(false)"
                  >
                    <i class="bi bi-sun-fill" aria-hidden="true" />
                    <span class="visually-hidden">Light theme</span>
                  </button>
                </div>
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </header>

    <main class="phi2-main w-100 d-flex flex-column">
      <div class="phi2-main-split">
        <div class="phi2-main-primary">
          <router-view />
        </div>
        <PhiWidgetDock />
      </div>
    </main>

    <footer class="phi2-footer border-top border-secondary flex-shrink-0">
      <div
        class="container-fluid py-2 px-3 d-flex flex-wrap align-items-center justify-content-between gap-2 gap-md-3"
      >
        <div class="small text-secondary phi2-footer-meta">
          <span>Phi (FI) — FlightGear · OpenAttitude</span>
          <span class="text-secondary mx-1">·</span>
          <span>{{ year }}</span>
        </div>
        <div v-if="phiAppConfig.showFooterConnection" class="phi2-footer-status d-flex flex-wrap align-items-center gap-2 ms-md-auto">
          <span
            class="badge rounded-pill align-middle"
            :class="connectionBadgeClass"
            role="status"
            :aria-label="connectionLabel"
          >
            {{ connectionLabel }}
          </span>
          <span v-if="!host.trim()" class="small text-secondary">
            <RouterLink class="link-info" :to="{ name: 'settings', query: linkQuery }">Settings</RouterLink>
            or
            <code class="text-info user-select-all">?fgfs=127.0.0.1:8080</code>
            <span class="text-secondary"> (no </span>
            <code class="text-info">ws://</code>
            <span class="text-secondary">)</span>
          </span>
        </div>
      </div>
    </footer>
  </div>
</template>

<style>
html,
body,
#app {
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  background-color: var(--bs-body-bg);
  color: var(--bs-body-color);
}

body {
  overflow: hidden;
}

.phi2-app {
  height: 100%;
  background-color: var(--bs-body-bg);
}

/** Fills viewport; primary column scrolls; widget dock scrolls independently (header/footer stay visible). */
.phi2-main {
  flex: 1 1 0;
  min-height: 0;
  overflow: hidden;
}

/**
 * Row between primary content and widget dock. {@code flex: 1 1 0} + {@code min-height: 0} keeps this row
 * viewport-bounded so {@code .phi2-main-primary} can scroll (Bootstrap {@code flex-grow-1} alone leaves
 * {@code flex-basis: auto} and the row grows with content, which disables scrolling).
 */
.phi2-main-split {
  display: flex;
  flex-direction: row;
  flex: 1 1 0;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
}

.phi2-main-primary {
  display: flex;
  flex-direction: column;
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
}

.phi2-brand {
  color: var(--bs-emphasis-color);
}

.phi2-header {
  background: linear-gradient(180deg, var(--phi2-header-top) 0%, var(--phi2-header-bottom) 100%);
  border-color: var(--bs-border-color-translucent) !important;
}

.phi2-header.phi2-header-compact .container-fluid {
  padding-top: 0.35rem;
  padding-bottom: 0.35rem;
}

html[data-bs-theme='dark'] {
  --phi2-header-top: #151a22;
  --phi2-header-bottom: #12151a;
  --phi2-footer-bg: #0e1116;
  --bs-body-bg: #0b0d10;
  --bs-body-color: #e9ecef;
}

html[data-bs-theme='light'] {
  --phi2-header-top: #f8f9fa;
  --phi2-header-bottom: #e9ecef;
  --phi2-footer-bg: #f1f3f5;
}

.phi2-logo {
  object-fit: contain;
  border-radius: 0.35rem;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.06);
}

.phi2-main-nav .nav-link {
  color: var(--bs-secondary-color);
  border-radius: var(--bs-border-radius);
}

.phi2-main-nav .nav-link:hover {
  color: var(--bs-emphasis-color);
  background-color: rgba(255, 255, 255, 0.06);
}

.phi2-main-nav .nav-link.active {
  color: var(--bs-emphasis-color);
  background-color: rgba(255, 255, 255, 0.1);
}

html[data-bs-theme='light'] .phi2-main-nav .nav-link:hover {
  background-color: rgba(0, 0, 0, 0.06);
}

html[data-bs-theme='light'] .phi2-main-nav .nav-link.active {
  background-color: rgba(0, 0, 0, 0.08);
}

.phi2-footer {
  background-color: var(--phi2-footer-bg);
  border-color: var(--bs-border-color-translucent) !important;
}

.phi2-footer-meta {
  min-width: 0;
}

.phi2-footer-status {
  min-width: 0;
}
</style>
