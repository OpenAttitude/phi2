<script setup lang="ts">
import PhiMapCanvas from '@/components/PhiMapCanvas.vue';
import { usePhiWidgetDockItem } from '@/composables/usePhiWidgetDockItem';

usePhiWidgetDockItem({
  id: 'phi2-map-dock',
  order: 25,
  component: PhiMapCanvas,
  props: { variant: 'widget', height: '240px' },
});
</script>

<template>
  <div class="phi2-map-page container-fluid px-3 pb-3 text-body d-flex flex-column">
    <div class="phi2-map-page__canvas flex-grow-1 min-h-0">
      <PhiMapCanvas variant="page" height="100%" />
    </div>
  </div>
</template>

<style scoped>
.phi2-map-page {
  flex: 1 1 0;
  min-height: 0;
}

.phi2-map-page__canvas {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.phi2-map-page__canvas > :deep(.phi-map-shell) {
  flex: 1 1 0;
  min-height: 0;
}
</style>
