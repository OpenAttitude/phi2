<script setup lang="ts">
import {
  canEditPropertyType,
  coercePropertyInput,
  fetchJsonPropertyNode,
  fgPathToHttpKey,
  isFgBoolPropertyType,
  type FgJsonProperty,
} from '@/api/flightgearJson';
import { setFgHttpProperty } from '@openattitude/core';
import { computed, nextTick, ref, watch } from 'vue';

import PropertyTreeItem from '@/components/PropertyTreeItem.vue';

const props = defineProps<{
  host: string;
  node: FgJsonProperty;
}>();

const expanded = ref(false);
const loading = ref(false);
const loadError = ref('');
const loadedChildren = ref<FgJsonProperty[] | null>(null);
const nodeDetail = ref<FgJsonProperty | null>(null);

/** Inline edit (old Phi valueEdit + POST /json + path). */
const editing = ref(false);
const draft = ref('');
const saving = ref(false);
const saveError = ref('');
const inputRef = ref<HTMLInputElement | null>(null);
const boolSelectRef = ref<HTMLSelectElement | null>(null);

const indexedName = computed(() =>
  props.node.index === 0 ? props.node.name : `${props.node.name}[${props.node.index}]`,
);

const hasChildren = computed(() => props.node.nChildren > 0);

/** Prefer detail from GET /json/…; listing rows can omit or stale {@code type}. */
const effectiveType = computed(() => nodeDetail.value?.type ?? props.node.type ?? '');

const valueText = computed(() => {
  const d = nodeDetail.value;
  if (d && d.value !== undefined && d.value !== null) {
    return formatValue(d.value);
  }
  if (props.node.value !== undefined && props.node.value !== null) {
    return formatValue(props.node.value);
  }
  return null;
});

const canEdit = computed(
  () => valueText.value !== null && canEditPropertyType(effectiveType.value),
);

const rawPropValue = computed((): unknown => {
  const d = nodeDetail.value;
  if (d && d.value !== undefined && d.value !== null) return d.value;
  if (props.node.value !== undefined && props.node.value !== null) return props.node.value;
  return undefined;
});

/** True/false editor: FG type bool/boolean, or JSON boolean value when type is odd. */
const useBoolSelect = computed(
  () => isFgBoolPropertyType(effectiveType.value) || typeof rawPropValue.value === 'boolean',
);

watch(
  () => props.node.path,
  () => {
    expanded.value = false;
    loadedChildren.value = null;
    nodeDetail.value = null;
    loadError.value = '';
    editing.value = false;
    saveError.value = '';
  },
);

function formatValue(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

async function toggle(): Promise<void> {
  loadError.value = '';
  if (!hasChildren.value) {
    await refreshSelf();
    return;
  }
  expanded.value = !expanded.value;
  if (expanded.value && loadedChildren.value === null) {
    await loadChildren();
  }
}

async function refreshSelf(): Promise<void> {
  loading.value = true;
  try {
    nodeDetail.value = await fetchJsonPropertyNode(props.host, props.node.path, 1);
  } catch (e) {
    loadError.value = e instanceof Error ? e.message : String(e);
  } finally {
    loading.value = false;
  }
}

async function loadChildren(): Promise<void> {
  loading.value = true;
  try {
    const data = await fetchJsonPropertyNode(props.host, props.node.path, 1);
    nodeDetail.value = data;
    loadedChildren.value = data.children ?? [];
  } catch (e) {
    loadError.value = e instanceof Error ? e.message : String(e);
    loadedChildren.value = [];
  } finally {
    loading.value = false;
  }
}

async function startEdit(): Promise<void> {
  if (!canEdit.value) return;
  saveError.value = '';
  try {
    nodeDetail.value = await fetchJsonPropertyNode(props.host, props.node.path, 1);
  } catch (e) {
    saveError.value = e instanceof Error ? e.message : String(e);
    return;
  }
  if (valueText.value === null) {
    saveError.value = 'No value to edit';
    return;
  }
  if (!canEditPropertyType(effectiveType.value)) {
    saveError.value = 'This property type cannot be edited';
    return;
  }
  if (useBoolSelect.value) {
    const vt = String(valueText.value ?? '').trim().toLowerCase();
    draft.value = vt === 'true' || vt === '1' ? 'true' : 'false';
  } else {
    draft.value = valueText.value ?? '';
  }
  editing.value = true;
  void nextTick(() => {
    boolSelectRef.value?.focus();
    inputRef.value?.focus();
  });
}

function cancelEdit(): void {
  editing.value = false;
  saveError.value = '';
}

async function commitEdit(): Promise<void> {
  if (!editing.value || saving.value) return;
  saving.value = true;
  saveError.value = '';
  try {
    const v = coercePropertyInput(draft.value, useBoolSelect.value ? 'bool' : effectiveType.value);
    const res = await setFgHttpProperty({
      host: props.host,
      propertyPath: fgPathToHttpKey(props.node.path),
      value: v,
    });
    if (!res.ok) {
      const t = await res.text().catch(() => '');
      throw new Error(t.trim() || `HTTP ${res.status}`);
    }
    editing.value = false;
    await refreshSelf();
  } catch (e) {
    saveError.value = e instanceof Error ? e.message : String(e);
    void nextTick(() => {
      boolSelectRef.value?.focus();
      inputRef.value?.focus();
    });
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <li class="phi2-prop-item list-unstyled">
    <div class="d-flex flex-wrap align-items-baseline gap-1 py-1 border-bottom border-secondary border-opacity-25">
      <button
        type="button"
        class="btn btn-link btn-sm p-0 text-secondary"
        :aria-expanded="expanded"
        :disabled="loading"
        @click="toggle"
      >
        <i
          v-if="hasChildren"
          class="bi"
          :class="expanded ? 'bi-caret-down-fill' : 'bi-caret-right-fill'"
          aria-hidden="true"
        />
        <i v-else class="bi bi-arrow-clockwise" aria-hidden="true" title="Refresh value" />
      </button>
      <span class="font-monospace small text-info text-break">{{ indexedName }}</span>
      <span class="small text-secondary">({{ effectiveType }})</span>

      <div v-if="!editing" class="ms-auto text-md-end flex-grow-1 min-w-0 d-flex justify-content-end align-items-center gap-2">
        <button
          v-if="canEdit"
          type="button"
          class="btn btn-link btn-sm font-monospace text-start text-break p-1 border border-secondary rounded"
          :title="`Edit value (${effectiveType})`"
          @click="startEdit"
        >
          {{ valueText }}
        </button>
        <span v-else-if="valueText !== null" class="font-monospace small text-break">{{ valueText }}</span>
      </div>

      <div
        v-else
        class="ms-auto flex-grow-1 min-w-0 d-flex flex-wrap align-items-center gap-1 justify-content-end"
        @keydown.escape.stop.prevent="cancelEdit"
      >
        <select
          v-if="useBoolSelect"
          ref="boolSelectRef"
          v-model="draft"
          class="form-select form-select-sm font-monospace"
          style="width: auto; min-width: 6rem; max-width: 32rem"
          :disabled="saving"
          :aria-invalid="saveError ? 'true' : 'false'"
          @keydown.enter.prevent="commitEdit"
        >
          <option value="true">true</option>
          <option value="false">false</option>
        </select>
        <input
          v-else
          ref="inputRef"
          v-model="draft"
          type="text"
          class="form-control form-control-sm font-monospace flex-grow-1"
          style="min-width: 8rem; max-width: 32rem"
          :disabled="saving"
          :aria-invalid="saveError ? 'true' : 'false'"
          @keydown.enter.prevent="commitEdit"
        />
        <button type="button" class="btn btn-sm btn-primary" :disabled="saving" @click.prevent="commitEdit">
          Save
        </button>
        <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="saving" @click.prevent="cancelEdit">
          Cancel
        </button>
      </div>
    </div>
    <p v-if="saveError" class="small text-danger mb-0 ps-4">{{ saveError }}</p>
    <p v-if="loadError" class="small text-danger mb-0 ps-4">{{ loadError }}</p>
    <ul
      v-if="expanded && loadedChildren?.length"
      class="list-unstyled border-start border-secondary border-opacity-25 ms-2 ps-2 mb-0"
    >
      <PropertyTreeItem v-for="c in loadedChildren" :key="c.path" :host="host" :node="c" />
    </ul>
  </li>
</template>
