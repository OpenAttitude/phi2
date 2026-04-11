/**
 * PropertyListener epsilons shared across Phi² so the Pinia store never logs mismatches
 * when multiple components subscribe to the same path.
 */

/** {@code /position/latitude-deg} and {@code /position/longitude-deg} (degrees). */
export const PHI_FG_LAT_LON_EPSILON = 0.000001;

/** {@code /orientation/heading-deg} (degrees). */
export const PHI_FG_HEADING_EPSILON = 0.05;

/** {@code /orientation/true-heading-deg} (degrees). */
export const PHI_FG_TRUE_HEADING_EPSILON = PHI_FG_HEADING_EPSILON;

/** {@code /velocities/airspeed-kt} (knots). */
export const PHI_FG_AIRSPEED_KT_EPSILON = 0.5;
