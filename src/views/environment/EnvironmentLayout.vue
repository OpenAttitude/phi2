<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import { environmentNavItems } from './environmentNav';

const route = useRoute();
const linkQuery = computed(() => ({ ...route.query }));
</script>

<template>
  <div class="container-fluid py-4 px-3 text-body">
    <header class="mb-4">
      <h1 class="h3 mb-1">Environment</h1>
      <p class="text-secondary small mb-0">
        Sub-sections mirror the old Phi structure. Only the date &amp; time screen is wired for now; other entries are
        placeholders.
      </p>
    </header>

    <div class="row g-4">
      <aside class="col-lg-3">
        <nav class="list-group shadow-sm" aria-label="Environment sections">
          <template v-for="(item, index) in environmentNavItems" :key="index">
            <RouterLink
              v-if="'routeName' in item"
              class="list-group-item list-group-item-action d-flex align-items-center gap-2"
              activeClass="active"
              :to="{ name: item.routeName, query: linkQuery }"
            >
              <i :class="['bi', item.icon]" aria-hidden="true" />
              <span>{{ item.label }}</span>
            </RouterLink>
            <span
              v-else
              class="list-group-item disabled d-flex align-items-center gap-2 text-body-secondary"
              :title="item.hint"
            >
              <i :class="['bi', item.icon]" aria-hidden="true" />
              <span>{{ item.label }}</span>
              <span v-if="item.hint" class="small ms-auto text-secondary">{{ item.hint }}</span>
            </span>
          </template>
        </nav>
      </aside>
      <div class="col-lg-9">
        <router-view />
      </div>
    </div>
  </div>
</template>
