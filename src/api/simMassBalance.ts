import { flightGearHttpBaseUrl } from '@openattitude/core';

import { fetchJsonPropertyNode, type FgJsonProperty } from '@/api/flightgearJson';

export type MbFuelTank = {
  index: number;
  name: string;
  capacityGal: number;
  densityPpg: number;
  levelGal: number;
  armIn: number;
  hidden: boolean;
};

export type MbPayloadStation = {
  index: number;
  name: string;
  massLb: number;
  minLb: number;
  maxLb: number;
  armIn: number;
};

export type MbCgLimitPoint = {
  position: number;
  mass: number;
};

function firstChildNamed(node: FgJsonProperty | undefined, childName: string): FgJsonProperty | undefined {
  return node?.children?.find((c) => c.name === childName);
}

function childNumber(node: FgJsonProperty | undefined, childName: string, fallback = 0): number {
  const c = firstChildNamed(node, childName);
  if (c?.value === undefined || c?.value === null) return fallback;
  const n = Number(c.value);
  return Number.isFinite(n) ? n : fallback;
}

/** Old Phi {@code GET /json/payload?d=2} → {@code weight[*]} stations. */
export function parsePayloadProperty(root: FgJsonProperty): MbPayloadStation[] {
  const loads: MbPayloadStation[] = [];
  for (const prop of root.children ?? []) {
    if (prop.name !== 'weight') continue;
    const w: MbPayloadStation = {
      index: loads.length,
      name: 'Load' + String(loads.length),
      massLb: 0,
      minLb: 0,
      maxLb: 0,
      armIn: 1,
    };
    for (const ch of prop.children ?? []) {
      if (ch.name === 'name') w.name = String(ch.value ?? w.name);
      else if (ch.name === 'weight-lb') w.massLb = Number(ch.value) || 0;
      else if (ch.name === 'min-lb') w.minLb = Number(ch.value) || 0;
      else if (ch.name === 'max-lb') w.maxLb = Number(ch.value) || 0;
      else if (ch.name === 'arm-in') w.armIn = Number(ch.value) || 1;
    }
    loads.push(w);
  }
  return loads;
}

/** Old Phi {@code GET /json/consumables/fuel?d=2} → {@code tank[*]}. */
export function parseFuelProperty(root: FgJsonProperty): MbFuelTank[] {
  const tanks: MbFuelTank[] = [];
  for (const prop of root.children ?? []) {
    if (prop.name !== 'tank') continue;
    const t: MbFuelTank = {
      index: tanks.length,
      name: 'Tank' + String(tanks.length),
      capacityGal: 0,
      densityPpg: 0,
      levelGal: 0,
      armIn: 1,
      hidden: false,
    };
    for (const ch of prop.children ?? []) {
      if (ch.name === 'name') t.name = String(ch.value ?? t.name);
      else if (ch.name === 'capacity-gal_us') t.capacityGal = Number(ch.value) || 0;
      else if (ch.name === 'density-ppg') t.densityPpg = Number(ch.value) || 0;
      else if (ch.name === 'level-gal_us') t.levelGal = Number(ch.value) || 0;
      else if (ch.name === 'arm-in') t.armIn = Number(ch.value) || 1;
      else if (ch.name === 'hidden') t.hidden = String(ch.value ?? 'false') !== 'false';
    }
    tanks.push(t);
  }
  return tanks;
}

/** Old Phi {@code GET /json/limits/mass-and-balance/cg/limit?d=2} → {@code entry[*]}. */
export function parseCgLimitProperty(root: FgJsonProperty): MbCgLimitPoint[] {
  const pts: MbCgLimitPoint[] = [];
  for (const prop of root.children ?? []) {
    if (prop.name !== 'entry') continue;
    pts.push({
      position: childNumber(prop, 'position', 0),
      mass: childNumber(prop, 'mass-lbs', 0),
    });
  }
  return pts;
}

export async function fetchMassBalancePayload(host: string): Promise<MbPayloadStation[]> {
  const root = await fetchJsonPropertyNode(host, '/payload', 2);
  return parsePayloadProperty(root);
}

export async function fetchMassBalanceFuel(host: string): Promise<MbFuelTank[]> {
  const root = await fetchJsonPropertyNode(host, '/consumables/fuel', 2);
  return parseFuelProperty(root);
}

export async function fetchMassBalanceCgLimits(host: string): Promise<MbCgLimitPoint[]> {
  const root = await fetchJsonPropertyNode(host, '/limits/mass-and-balance/cg/limit', 2);
  return parseCgLimitProperty(root);
}

/**
 * POST {@code /json/...} with {@code { name, value }} (FlightGear {@code JSON::toProp}), matching old Phi
 * {@code jquery.post('/json/consumables/fuel/tank[n]', JSON.stringify({ name: 'level-gal_us', value }))}.
 */
export async function postFgJsonChildValue(
  host: string,
  jsonRelativePath: string,
  leafName: string,
  value: string | number | boolean,
): Promise<void> {
  const base = flightGearHttpBaseUrl(host);
  const trimmed = jsonRelativePath.replace(/^\/+/, '');
  const url = `${base}/json/${trimmed
    .split('/')
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/')}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: leafName, value }),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(`POST ${url}: ${res.status}${t ? ` ${t.slice(0, 120)}` : ''}`);
  }
}

export function tankPostPath(index: number): string {
  return `consumables/fuel/tank[${index}]`;
}

export function payloadPostPath(index: number): string {
  return `payload/weight[${index}]`;
}
