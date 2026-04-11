export type SimulatorNavItem =
  | { routeName: string; label: string; icon: string }
  | { label: string; icon: string; placeholder: true; hint?: string };

export const simulatorNavItems: SimulatorNavItem[] = [
  { routeName: 'simulator-overview', label: 'Overview', icon: 'bi-display' },
  { routeName: 'simulator-property-tree', label: 'Property tree', icon: 'bi-diagram-3' },
  { routeName: 'simulator-nasal-repl', label: 'Nasal REPL', icon: 'bi-terminal' },
  { routeName: 'simulator-screenshot', label: 'Screenshot', icon: 'bi-camera' },
  { routeName: 'simulator-reset-exit', label: 'Reset & exit', icon: 'bi-power' },
];
