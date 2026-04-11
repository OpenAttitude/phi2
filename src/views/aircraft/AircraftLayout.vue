<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import { aircraftNavItems } from './aircraftNav';

const route = useRoute();
const linkQuery = computed(() => ({ ...route.query }));
</script>

<template>
  <div class="container-fluid py-4 px-3 text-body">
    <header class="mb-4">
      <h1 class="h3 mb-1">Aircraft</h1>
      <p class="text-secondary small mb-0">
        Splash, help, checklists, and mass &amp; balance use the same FlightGear HTTP JSON paths as old Phi
        (<code class="text-info">/json/sim/…</code>, <code class="text-info">/aircraft-dir/thumbnail.jpg</code>, etc.).
      </p>
    </header>

    <div class="row g-4">
      <aside class="col-lg-3">
        <nav class="list-group shadow-sm" aria-label="Aircraft sections">
          <RouterLink
            v-for="item in aircraftNavItems"
            :key="item.routeName"
            class="list-group-item list-group-item-action d-flex align-items-center gap-2"
            activeClass="active"
            :to="{ name: item.routeName, query: linkQuery }"
          >
            <i :class="['bi', item.icon]" aria-hidden="true" />
            <span>{{ item.label }}</span>
          </RouterLink>
        </nav>
      </aside>
      <div class="col-lg-9">
        <router-view />
      </div>
    </div>
  </div>
</template>
