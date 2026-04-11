<script setup lang="ts">
import { usePhiDemoPropertyBindings } from '@/composables/usePhiDemoPropertyBindings';

const { indicatedAltitudeFt, headingDeg, indicatedAirspeedKt } = usePhiDemoPropertyBindings();

function fmt(v: unknown, digits: number): string {
  if (v == null || Number.isNaN(Number(v))) return '—';
  return Number(v).toFixed(digits);
}
</script>

<template>
  <div class="phi-demo-snapshot-widget p-3 small">
    <div class="text-uppercase text-secondary fw-semibold mb-2" style="font-size: 0.65rem; letter-spacing: 0.04em">
      Snapshot
    </div>
    <div class="d-flex flex-column gap-2 mb-0">
      <div>
        <div class="text-secondary mb-0">IAS</div>
        <div class="font-monospace">{{ fmt(indicatedAirspeedKt, 0) }} kt</div>
      </div>
      <div>
        <div class="text-secondary mb-0">Alt</div>
        <div class="font-monospace">{{ fmt(indicatedAltitudeFt, 0) }} ft</div>
      </div>
      <div>
        <div class="text-secondary mb-0">Hdg</div>
        <div class="font-monospace">{{ fmt(headingDeg, 1) }}°</div>
      </div>
    </div>
  </div>
</template>
