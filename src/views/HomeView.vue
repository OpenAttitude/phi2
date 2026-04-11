<script setup lang="ts">
import PhiDemoSnapshotWidget from '@/components/widgets/PhiDemoSnapshotWidget.vue';
import { usePhiDemoPropertyBindings } from '@/composables/usePhiDemoPropertyBindings';
import { usePhiWidgetDockItem } from '@/composables/usePhiWidgetDockItem';

usePhiWidgetDockItem({
  id: 'phi2-home-snapshot',
  order: 10,
  component: PhiDemoSnapshotWidget,
});

const {
  utcDaySeconds,
  indicatedAltitudeFt,
  headingDeg,
  latitudeDeg,
  longitudeDeg,
  indicatedAirspeedKt,
} = usePhiDemoPropertyBindings();

function formatCoord(value: unknown): string {
  if (value == null || Number.isNaN(Number(value))) return '—';
  return Number(value).toFixed(5);
}

function formatNumber(value: unknown, digits: number): string {
  if (value == null || Number.isNaN(Number(value))) return '—';
  return Number(value).toFixed(digits);
}
</script>

<template>
  <div class="phi2-shell text-body py-4">
    <div class="container-fluid pb-4 px-3">
      <p class="text-secondary small mb-4">
        Vue shell for the next-generation Phi front end. Uses the same <code class="text-info">?fgfs=</code> host
        convention and <code class="text-info">@openattitude/core</code> PropertyListener wiring as the Seneca II
        panel. Connection status is shown in the footer.
      </p>

      <div class="card border shadow-sm">
        <div class="card-body">
          <h2 class="h5 card-title">Sample property stream</h2>
          <p class="text-secondary small">
            Values update when FlightGear is running with the generic PropertyListener and the paths exist for your
            aircraft.
          </p>
          <div class="table-responsive">
            <table class="table table-striped table-sm align-middle mb-0">
              <thead>
                <tr>
                  <th scope="col">Property</th>
                  <th scope="col">Value</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><code>/sim/time/utc/day-seconds</code></td>
                  <td>{{ formatNumber(utcDaySeconds, 1) }}</td>
                </tr>
                <tr>
                  <td><code>/instrumentation/altimeter/indicated-altitude-ft</code></td>
                  <td>{{ formatNumber(indicatedAltitudeFt, 0) }} ft</td>
                </tr>
                <tr>
                  <td><code>/instrumentation/airspeed-indicator/indicated-speed-kt</code></td>
                  <td>{{ formatNumber(indicatedAirspeedKt, 0) }} kt</td>
                </tr>
                <tr>
                  <td><code>/orientation/heading-deg</code></td>
                  <td>{{ formatNumber(headingDeg, 1) }}°</td>
                </tr>
                <tr>
                  <td><code>/position/latitude-deg</code></td>
                  <td>{{ formatCoord(latitudeDeg) }}°</td>
                </tr>
                <tr>
                  <td><code>/position/longitude-deg</code></td>
                  <td>{{ formatCoord(longitudeDeg) }}°</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.phi2-shell :where(.table) {
  --bs-table-bg: transparent;
}
</style>
