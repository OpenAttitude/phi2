import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';

const connectionProps = (route: { query: Record<string, unknown> }) => ({
  fgfs: route.query.fgfs as string | undefined,
});

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: () => import('./views/HomeView.vue'),
  },
  {
    path: '/aircraft',
    component: () => import('./views/aircraft/AircraftLayout.vue'),
    redirect: { name: 'aircraft-overview' },
    children: [
      {
        path: 'overview',
        name: 'aircraft-overview',
        component: () => import('./views/aircraft/AircraftOverviewView.vue'),
      },
      {
        path: 'help',
        name: 'aircraft-help',
        component: () => import('./views/aircraft/AircraftHelpView.vue'),
      },
      {
        path: 'checklists',
        name: 'aircraft-checklists',
        component: () => import('./views/aircraft/AircraftChecklistsView.vue'),
      },
      {
        path: 'mass-balance',
        name: 'aircraft-mass-balance',
        component: () => import('./views/aircraft/AircraftMassBalanceView.vue'),
      },
    ],
  },
  {
    path: '/environment',
    component: () => import('./views/environment/EnvironmentLayout.vue'),
    redirect: { name: 'environment-datetime' },
    children: [
      {
        path: 'datetime',
        name: 'environment-datetime',
        component: () => import('./views/environment/EnvironmentDateTimeView.vue'),
      },
    ],
  },
  {
    path: '/map',
    name: 'map',
    component: () => import('./views/MapView.vue'),
  },
  {
    path: '/tools',
    name: 'tools',
    component: () => import('./views/ToolsView.vue'),
  },
  {
    path: '/simulator',
    component: () => import('./views/simulator/SimulatorLayout.vue'),
    redirect: { name: 'simulator-overview' },
    children: [
      {
        path: 'overview',
        name: 'simulator-overview',
        component: () => import('./views/simulator/SimulatorOverviewView.vue'),
      },
      {
        path: 'property-tree',
        name: 'simulator-property-tree',
        component: () => import('./views/simulator/SimulatorPropertyTreeView.vue'),
      },
      {
        path: 'nasal-repl',
        name: 'simulator-nasal-repl',
        component: () => import('./views/simulator/SimulatorNasalReplView.vue'),
      },
      {
        path: 'screenshot',
        name: 'simulator-screenshot',
        component: () => import('./views/simulator/SimulatorScreenshotView.vue'),
      },
      {
        path: 'reset-exit',
        name: 'simulator-reset-exit',
        component: () => import('./views/simulator/SimulatorResetExitView.vue'),
      },
    ],
  },
  {
    path: '/help',
    name: 'help',
    component: () => import('./views/HelpView.vue'),
  },
  {
    path: '/settings',
    name: 'settings',
    component: () => import('./views/SettingsView.vue'),
    props: connectionProps,
  },
];

export default createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  linkActiveClass: 'active',
  routes,
});
