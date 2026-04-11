<script setup lang="ts">
import {
  buildNasalCommandArgs,
  runFgHttpCommand,
  sendFgExecCommand,
  useFlightGearPanelPropertiesStore,
} from '@openattitude/core';
import { computed, ref } from 'vue';

type LogLine = { id: number; at: Date; kind: 'sent' | 'err' | 'info'; text: string };

const flightGearPanelPropertiesStore = useFlightGearPanelPropertiesStore();

const host = computed(() => flightGearPanelPropertiesStore.host.trim());
const isConnected = computed(() => flightGearPanelPropertiesStore.isConnected);

const script = ref('print("Hello from Phi2\\n");');
const moduleName = ref('');
const running = ref(false);
const log = ref<LogLine[]>([]);
let logId = 0;

const canRun = computed(() => host.value.length > 0 && script.value.trim().length > 0 && !running.value);

function pushLog(kind: LogLine['kind'], text: string): void {
  log.value = [{ id: ++logId, at: new Date(), kind, text }, ...log.value].slice(0, 200);
}

function clearLog(): void {
  log.value = [];
}

async function runNasal(): Promise<void> {
  const h = host.value.trim();
  if (!h) {
    pushLog('err', 'Set a FlightGear host in Settings or ?fgfs=host:port.');
    return;
  }
  const src = script.value;
  if (!src.trim()) {
    pushLog('err', 'Script is empty.');
    return;
  }

  const mod = moduleName.value.trim();
  const args = buildNasalCommandArgs(src, mod || undefined);

  running.value = true;
  try {
    if (isConnected.value) {
      sendFgExecCommand(
        (line) => flightGearPanelPropertiesStore.sendPropertyListenerRaw(line),
        'nasal',
        args,
      );
      pushLog(
        'sent',
        'Sent nasal fgcommand via PropertyListener. print/println output appears in the FlightGear log, not in this panel yet.',
      );
    } else {
      const res = await runFgHttpCommand({ host: h, command: 'nasal', args });
      if (!res.ok) {
        const t = await res.text().catch(() => '');
        throw new Error(t.trim() || `HTTP ${res.status}`);
      }
      pushLog(
        'sent',
        'Sent nasal fgcommand (short WebSocket). Use a connected PropertyListener session for fewer round-trips.',
      );
    }
  } catch (e) {
    pushLog('err', e instanceof Error ? e.message : String(e));
  } finally {
    running.value = false;
  }
}

function onEditorKeydown(e: KeyboardEvent): void {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    void runNasal();
  }
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
</script>

<template>
  <div class="simulator-nasal-repl">
    <h2 class="h5 mb-3">Nasal REPL</h2>

    <p class="text-secondary small mb-3">
      Runs FlightGear’s <code class="text-info">nasal</code> fgcommand (<code>script</code> / optional
      <code>module</code>) over PropertyListener <code>exec</code>, same mechanism as
      <code>POST /run.cgi?value=nasal</code>. A future <strong>Nasal debugger</strong> can build on this view.
    </p>

    <div v-if="!host" class="alert alert-warning small border shadow-sm">
      Set a FlightGear host in <strong>Settings</strong> or <code class="text-info">?fgfs=127.0.0.1:5500</code>.
    </div>

    <div class="alert alert-secondary border shadow-sm small mb-4" role="note">
      <strong>Limitation:</strong> the simulator does not stream Nasal stdout back on this WebSocket; use the FG console or
      log for <code>print</code> output. Errors in the command channel are not always visible here.
    </div>

    <div class="card border shadow-sm mb-3">
      <div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
        <span>Script</span>
        <span class="small text-secondary font-monospace">Ctrl+Enter / ⌘+Enter to run</span>
      </div>
      <div class="card-body">
        <label for="phi2-nasal-module" class="form-label small text-secondary">Module namespace (optional)</label>
        <input
          id="phi2-nasal-module"
          v-model="moduleName"
          type="text"
          class="form-control form-control-sm font-monospace mb-3"
          placeholder="e.g. debug (empty = default)"
          autocomplete="off"
        />
        <label for="phi2-nasal-script" class="form-label small text-secondary">Nasal source</label>
        <textarea
          id="phi2-nasal-script"
          v-model="script"
          class="form-control font-monospace"
          rows="12"
          spellcheck="false"
          :disabled="running"
          @keydown="onEditorKeydown"
        />
      </div>
    </div>

    <div class="d-flex flex-wrap gap-2 mb-4">
      <button type="button" class="btn btn-primary" :disabled="!canRun" @click="runNasal">
        <span v-if="running" class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true" />
        Run
      </button>
      <button type="button" class="btn btn-outline-secondary" :disabled="running" @click="clearLog">Clear log</button>
      <span v-if="host" class="small text-secondary align-self-center">
        Host: <span class="font-monospace text-info">{{ host }}</span>
        <span v-if="isConnected" class="text-success ms-1">· PropertyListener connected</span>
        <span v-else class="text-warning ms-1">· not connected (one-shot WS will be used)</span>
      </span>
    </div>

    <div class="card border shadow-sm">
      <div class="card-header py-2">Session log</div>
      <div class="card-body p-0">
        <ul
          v-if="log.length"
          class="list-unstyled mb-0 phi2-nasal-log font-monospace small"
          style="max-height: 16rem; overflow-y: auto"
        >
          <li
            v-for="line in log"
            :key="line.id"
            class="px-3 py-2 border-bottom border-secondary border-opacity-25"
            :class="{
              'text-danger': line.kind === 'err',
              'text-success': line.kind === 'sent',
              'text-secondary': line.kind === 'info',
            }"
          >
            <span class="text-secondary user-select-none">{{ formatTime(line.at) }}</span>
            {{ line.text }}
          </li>
        </ul>
        <p v-else class="text-secondary small mb-0 p-3">No messages yet.</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.phi2-nasal-log li {
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
