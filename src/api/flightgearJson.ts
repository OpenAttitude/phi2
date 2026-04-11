import { flightGearHttpBaseUrl } from '@openattitude/core';

/** JSON property object from FlightGear {@code JsonUriHandler} ({@code jsonprops.cxx} / wiki). */
export type FgJsonProperty = {
  path: string;
  name: string;
  type: string;
  index: number;
  nChildren: number;
  value?: string | number | boolean | null;
  children?: FgJsonProperty[];
};

function sortChildren(nodes: FgJsonProperty[]): FgJsonProperty[] {
  return [...nodes].sort((a, b) => {
    if (a.name === b.name) return a.index - b.index;
    return a.name.localeCompare(b.name);
  });
}

/**
 * {@code GET /json/&lt;path&gt;?d=&lt;depth&gt;&i=y} — same as old Phi {@code jquery.get('/json' + path)}.
 *
 * **Why not PropertyListener WebSocket?** FlightGear’s WS {@code get} handler always serializes with depth {@code 0}
 * ({@code PropertyChangeWebsocket::handleGetCommand} → {@code JSON::toJsonString(..., 0, ...)}), so responses omit
 * {@code children}. Recursive browsing needs {@code d ≥ 1} from the HTTP JSON handler ({@code JsonUriHandler}).
 *
 * @param fgAbsolutePath FlightGear path e.g. {@code /sim/time} or {@code /} for root.
 */
export async function fetchJsonPropertyNode(
  host: string,
  fgAbsolutePath: string,
  depth = 1,
): Promise<FgJsonProperty> {
  const base = flightGearHttpBaseUrl(host);
  const q = new URLSearchParams({ d: String(Math.max(1, depth)), i: 'y' });
  const trimmed = fgAbsolutePath.replace(/^\/+/, '').replace(/\/+$/, '');
  const url = trimmed
    ? `${base}/json/${trimmed
        .split('/')
        .filter(Boolean)
        .map(encodeURIComponent)
        .join('/')}?${q}`
    : `${base}/json/?${q}`;

  const res = await fetch(url);
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(`GET ${url}: ${res.status}${t ? ` ${t.slice(0, 120)}` : ''}`);
  }
  const data = (await res.json()) as FgJsonProperty;
  if (data.children?.length) {
    data.children = sortChildren(data.children);
  }
  return data;
}

export { sortChildren };

/** SimGear / {@code jsonprops.cxx} use {@code "bool"}; accept {@code "boolean"} for safety. */
export function isFgBoolPropertyType(fgType: string | undefined | null): boolean {
  const t = (fgType ?? '').trim().toLowerCase();
  return t === 'bool' || t === 'boolean';
}

/** Types FlightGear can set via {@code POST /json/...} with a scalar {@code value} (see {@code JSON::setValueFromJSON}). */
export function canEditPropertyType(fgType: string): boolean {
  const t = fgType.toLowerCase();
  return t !== '-' && t !== 'alias' && t !== 'vec3d' && t !== 'vec4d' && t !== 'extended';
}

/**
 * Turn user input into a JSON value for {@code setFgHttpProperty}, matching scalar SimGear types.
 * Old Phi always sent strings; we emit numbers/bools when the property type warrants it.
 */
export function coercePropertyInput(raw: string, fgType: string): string | number | boolean {
  const t = fgType.toLowerCase();
  const s = raw.trim();

  if (t === 'bool' || t === 'boolean') {
    const sl = s.toLowerCase();
    if (sl === 'true' || sl === '1' || sl === 'yes') return true;
    if (sl === 'false' || sl === '0' || sl === 'no' || sl === '') return false;
    throw new Error('Boolean: use true or false');
  }

  if (t === 'int' || t === 'long') {
    const n = Number.parseInt(s, 10);
    if (Number.isNaN(n)) throw new Error('Expected an integer');
    return n;
  }

  if (t === 'float' || t === 'double') {
    const n = Number.parseFloat(s);
    if (Number.isNaN(n)) throw new Error('Expected a number');
    return n;
  }

  return s;
}

/** Strip leading slash for {@code setFgHttpProperty} / HTTP path segment. */
export function fgPathToHttpKey(fgAbsolutePath: string): string {
  return fgAbsolutePath.replace(/^\/+/, '');
}
