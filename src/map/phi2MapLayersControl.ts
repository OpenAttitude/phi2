import type { IControl, Map as MlMap } from 'maplibre-gl';

/** Compact “stacked layers” glyph for the map control button. */
const LAYERS_BTN_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">' +
  '<path opacity="0.45" d="M10 12 3 8.5 10 5l7 3.5-7 3.5z"/>' +
  '<path opacity="0.72" d="M10 15 3 11.5 10 8l7 3.5-7 3.5z"/>' +
  '<path d="M10 10 3 6.5 10 3l7 3.5-7 3.5z"/>' +
  '</svg>';

export type Phi2MapLayersControlHandle = {
  control: IControl;
  /** Keep checkbox + map layer in sync after style reload or external state changes. */
  syncFromState(): void;
};

/**
 * MapLibre {@link IControl}: “Layers” toggle with overlay checkboxes (own-ship flight path).
 * Uses {@link Map.setLayoutProperty} {@code visibility} for the flight path line layer.
 */
export function createPhi2MapLayersControl(params: {
  flightPathLayerId: string;
  isFlightPathVisible: () => boolean;
  setFlightPathVisible: (visible: boolean) => void;
}): Phi2MapLayersControlHandle {
  let map: MlMap | undefined;
  let root: HTMLDivElement | null = null;
  let panel: HTMLDivElement | null = null;
  let toggleBtn: HTMLButtonElement | null = null;
  let flightPathCb: HTMLInputElement | null = null;
  let panelOpen = false;

  function applyFlightPathVisibility(): void {
    const m = map;
    if (!m?.getLayer(params.flightPathLayerId)) return;
    const vis = params.isFlightPathVisible() ? 'visible' : 'none';
    m.setLayoutProperty(params.flightPathLayerId, 'visibility', vis);
  }

  function syncFromState(): void {
    if (flightPathCb) flightPathCb.checked = params.isFlightPathVisible();
    applyFlightPathVisibility();
  }

  function setPanelOpen(open: boolean): void {
    panelOpen = open;
    if (panel) panel.hidden = !open;
    toggleBtn?.setAttribute('aria-expanded', String(open));
  }

  const control: IControl = {
    getDefaultPosition: () => 'top-left',

    onAdd(ml: MlMap): HTMLElement {
      map = ml;

      root = document.createElement('div');
      root.className = 'maplibregl-ctrl phi2-map-layers-root';

      const group = document.createElement('div');
      group.className = 'maplibregl-ctrl maplibregl-ctrl-group';

      toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'maplibregl-ctrl-icon phi2-map-layers-toggle';
      toggleBtn.title = 'Map layers';
      toggleBtn.setAttribute('aria-label', 'Map layers');
      toggleBtn.setAttribute('aria-expanded', 'false');
      toggleBtn.innerHTML = LAYERS_BTN_SVG;
      toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        setPanelOpen(!panelOpen);
      });

      panel = document.createElement('div');
      panel.className = 'phi2-map-layers-panel';
      panel.hidden = true;
      panel.setAttribute('role', 'group');
      panel.setAttribute('aria-label', 'Map overlays');

      const label = document.createElement('label');
      label.className = 'phi2-map-layers-row';

      flightPathCb = document.createElement('input');
      flightPathCb.type = 'checkbox';
      flightPathCb.checked = params.isFlightPathVisible();
      flightPathCb.addEventListener('change', () => {
        params.setFlightPathVisible(flightPathCb!.checked);
        applyFlightPathVisibility();
      });

      const span = document.createElement('span');
      span.textContent = 'Flight path';

      label.append(flightPathCb, span);
      panel.append(label);

      group.appendChild(toggleBtn);
      root.append(group, panel);

      ml.getContainer().addEventListener('click', onMapContainerClick);
      return root;
    },

    onRemove(mapInstance: MlMap): void {
      mapInstance.getContainer().removeEventListener('click', onMapContainerClick);
      root?.remove();
      root = null;
      panel = null;
      toggleBtn = null;
      flightPathCb = null;
      map = undefined;
      panelOpen = false;
    },
  };

  function onMapContainerClick(ev: MouseEvent): void {
    if (!panelOpen || !root || !panel) return;
    const t = ev.target as Node;
    if (root.contains(t)) return;
    setPanelOpen(false);
  }

  return { control, syncFromState };
}
