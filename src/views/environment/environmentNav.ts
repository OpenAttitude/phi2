export type EnvironmentNavItem =
  | { routeName: string; label: string; icon: string }
  | { label: string; icon: string; placeholder: true; hint?: string };

export const environmentNavItems: EnvironmentNavItem[] = [
  { routeName: 'environment-datetime', label: 'Date & time', icon: 'bi-calendar3' },
  { label: 'Weather', icon: 'bi-cloud-sun', placeholder: true, hint: 'Later' },
  { label: 'METAR', icon: 'bi-cloud-fog2', placeholder: true, hint: 'Later' },
];
