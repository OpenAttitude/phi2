import { fetchJsonPropertyNode, type FgJsonProperty } from '@/api/flightgearJson';

export type FgChecklist = {
  title: string;
  abnormal: boolean;
  items: { name: string; value: string }[];
};

function firstChildNamed(node: FgJsonProperty | undefined, childName: string): FgJsonProperty | undefined {
  return node?.children?.find((c) => c.name === childName);
}

function childScalar(node: FgJsonProperty | undefined, childName: string, fallback: string): string {
  const c = firstChildNamed(node, childName);
  if (c?.value === undefined || c?.value === null) return fallback;
  return String(c.value);
}

/**
 * Parse {@code /sim/checklists} JSON (depth ≥ 3) like old Phi {@code topics/Aircraft/Checklists.js} +
 * {@code SGPropertyNode#getChildren("checklist")} / {@code "item"}.
 */
export function parseSimChecklistsProperty(root: FgJsonProperty): FgChecklist[] {
  const lists: FgChecklist[] = [];
  for (const checklistNode of root.children ?? []) {
    if (checklistNode.name !== 'checklist') continue;
    const title = childScalar(checklistNode, 'title', 'unnamed');
    const typeStr = childScalar(checklistNode, 'type', '');
    const items: FgChecklist['items'] = [];
    for (const itemNode of checklistNode.children ?? []) {
      if (itemNode.name !== 'item') continue;
      items.push({
        name: childScalar(itemNode, 'name', 'unnamed'),
        value: childScalar(itemNode, 'value', ''),
      });
    }
    lists.push({ title, abnormal: typeStr === 'abnormal', items });
  }
  return lists;
}

/** Same request as old Phi: {@code GET /json/sim/checklists?d=3}. */
export async function fetchSimChecklists(host: string): Promise<FgChecklist[]> {
  const root = await fetchJsonPropertyNode(host, '/sim/checklists', 3);
  return parseSimChecklistsProperty(root);
}
