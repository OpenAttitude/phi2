import { flightGearHttpBaseUrl } from '@openattitude/core';
import { marked } from 'marked';

import { fetchJsonPropertyNode, type FgJsonProperty } from '@/api/flightgearJson';

/** Same path as old Phi: {@code GET /aircraft-dir/thumbnail.jpg} on the FlightGear HTTP port. */
export function aircraftThumbnailUrl(host: string, cacheBust: number | string = Date.now()): string {
  const base = flightGearHttpBaseUrl(host);
  return `${base}/aircraft-dir/thumbnail.jpg?n=${encodeURIComponent(String(cacheBust))}`;
}

async function fetchSimScalarString(host: string, fgPath: string): Promise<string> {
  const node = await fetchJsonPropertyNode(host, fgPath, 1);
  if (node.value === undefined || node.value === null) return '';
  return String(node.value);
}

/** Short aircraft title (FG {@code /sim/description}). */
export function fetchSimDescription(host: string): Promise<string> {
  return fetchSimScalarString(host, '/sim/description');
}

/** Long blurb (FG {@code /sim/long-description}). */
export function fetchSimLongDescription(host: string): Promise<string> {
  return fetchSimScalarString(host, '/sim/long-description');
}

export type SimHelpBlock =
  | { type: 'line'; text: string }
  | { type: 'text'; html: string }
  | { type: 'key'; name: string; desc: string };

/**
 * Parse {@code /sim/help} JSON (depth ≥ 2) the same way as old Phi {@code topics/Aircraft/Help.js}.
 */
export function parseSimHelpProperty(root: FgJsonProperty): { title: string; blocks: SimHelpBlock[] } {
  let title = '';
  const blocks: SimHelpBlock[] = [];
  const children = root.children ?? [];

  for (const prop of children) {
    if (prop.name === 'title') {
      title = String(prop.value ?? '');
    } else if (prop.name === 'line') {
      blocks.push({ type: 'line', text: String(prop.value ?? '') });
    } else if (prop.name === 'text') {
      const raw = String(prop.value ?? '');
      const html = typeof marked.parse === 'function' ? String(marked.parse(raw, { async: false })) : raw;
      blocks.push({ type: 'text', html });
    } else if (prop.name === 'key') {
      let name = 'noname';
      let desc = 'nothing';
      for (const ch of prop.children ?? []) {
        if (ch.name === 'name') name = String(ch.value ?? '');
        if (ch.name === 'desc') desc = String(ch.value ?? '');
      }
      blocks.push({ type: 'key', name, desc });
    }
  }

  return { title, blocks };
}

/** Load structured aircraft help (FG {@code /sim/help?d=2} in old Phi). */
export async function fetchSimHelp(host: string): Promise<{ title: string; blocks: SimHelpBlock[] }> {
  const node = await fetchJsonPropertyNode(host, '/sim/help', 2);
  return parseSimHelpProperty(node);
}
