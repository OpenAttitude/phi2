import { installPanelMath } from '@openattitude/core';
import { createPinia } from 'pinia';
import { createApp } from 'vue';

import 'bootstrap/dist/css/bootstrap.css';
import 'bootstrap-icons/font/bootstrap-icons.min.css';

import { ensureMaplibreWorker } from '@/map/maplibreWorkerSetup';

import App from './App.vue';
import router from './router';

installPanelMath();
ensureMaplibreWorker();

const app = createApp(App);
app.use(createPinia());
app.use(router);
app.mount('#app');
