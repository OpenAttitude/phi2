import { useFlightGearPanelPropertiesStore } from '@openattitude/core';

/**
 * Subscribes to a small set of FlightGear properties to validate the PropertyListener link.
 * Expand this surface as Phi2 grows beyond the shell.
 */
export function usePhiDemoPropertyBindings() {
  const flightGearPanelPropertiesStore = useFlightGearPanelPropertiesStore();

  const utcDaySeconds = flightGearPanelPropertiesStore.subscribe('/sim/time/utc/day-seconds', { e: 0.5 });
  const indicatedAltitudeFt = flightGearPanelPropertiesStore.subscribe(
    '/instrumentation/altimeter/indicated-altitude-ft',
    { e: 0.2 },
  );
  const headingDeg = flightGearPanelPropertiesStore.subscribe('/orientation/heading-deg', { e: 0.2 });
  const latitudeDeg = flightGearPanelPropertiesStore.subscribe('/position/latitude-deg', { e: 0.000001 });
  const longitudeDeg = flightGearPanelPropertiesStore.subscribe('/position/longitude-deg', { e: 0.000001 });
  const indicatedAirspeedKt = flightGearPanelPropertiesStore.subscribe(
    '/instrumentation/airspeed-indicator/indicated-speed-kt',
    { e: 0.2 },
  );

  return {
    flightGearPanelPropertiesStore,
    utcDaySeconds,
    indicatedAltitudeFt,
    headingDeg,
    latitudeDeg,
    longitudeDeg,
    indicatedAirspeedKt,
  };
}
