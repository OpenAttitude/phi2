export const aircraftNavItems = [
  { routeName: 'aircraft-overview' as const, label: 'Overview', icon: 'bi-image' },
  { routeName: 'aircraft-help' as const, label: 'Aircraft help', icon: 'bi-question-circle' },
  { routeName: 'aircraft-checklists' as const, label: 'Checklists', icon: 'bi-list-check' },
  { routeName: 'aircraft-mass-balance' as const, label: 'Mass & balance', icon: 'bi-bezier2' },
] as const;
