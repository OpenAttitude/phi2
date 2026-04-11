<script setup lang="ts">
import { runFgHttpCommand, sendFgExecCommand, useFlightGearPanelPropertiesStore } from '@openattitude/core';
import { computed, ref } from 'vue';

const flightGearPanelPropertiesStore = useFlightGearPanelPropertiesStore();

const host = computed(() => flightGearPanelPropertiesStore.host.trim());
const isConnected = computed(() => flightGearPanelPropertiesStore.isConnected);
const canAct = computed(() => host.value.length > 0);

const busy = ref(false);
const statusMessage = ref('');
const statusKind = ref<'ok' | 'err' | ''>('');

function setStatus(kind: 'ok' | 'err', msg: string): void {
  statusKind.value = kind;
  statusMessage.value = msg;
}

function clearStatus(): void {
  statusKind.value = '';
  statusMessage.value = '';
}

async function sendFgCommand(command: 'reset' | 'exit'): Promise<void> {
  const h = host.value.trim();
  if (!h) {
    setStatus('err', 'Set a FlightGear host in Settings or ?fgfs=host:port.');
    return;
  }

  if (command === 'exit') {
    if (!window.confirm('Quit FlightGear? The simulator will exit and unsaved work may be lost.')) {
      return;
    }
  } else {
    if (
      !window.confirm(
        'Send reset to FlightGear? This runs the reset fgcommand (session / aircraft reload depending on setup).',
      )
    ) {
      return;
    }
  }

  busy.value = true;
  clearStatus();
  try {
    if (isConnected.value) {
      sendFgExecCommand(
        (line) => flightGearPanelPropertiesStore.sendPropertyListenerRaw(line),
        command,
        {},
      );
      setStatus('ok', `Sent “${command}” via PropertyListener.`);
    } else {
      const res = await runFgHttpCommand({ host: h, command, args: {} });
      if (!res.ok) {
        const t = await res.text().catch(() => '');
        throw new Error(t.trim() || `HTTP ${res.status}`);
      }
      setStatus('ok', `Sent “${command}” (short WebSocket).`);
    }
  } catch (e) {
    setStatus('err', e instanceof Error ? e.message : String(e));
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="simulator-reset-exit">
    <h2 class="h5 mb-3">Reset &amp; exit</h2>

    <p class="text-secondary small mb-3">
      Runs the built-in <code class="text-info">reset</code> and <code class="text-info">exit</code> fgcommands the
      same way as old Phi’s <code>POST /run.cgi?value=reset</code> / <code>exit</code>: PropertyListener
      <code>exec</code> when connected, otherwise a short WebSocket to the same host.
    </p>

    <div
      v-if="statusMessage"
      class="alert border shadow-sm small mb-3"
      role="status"
      :class="statusKind === 'ok' ? 'alert-success' : 'alert-danger'"
    >
      {{ statusMessage }}
    </div>

    <div v-if="!host" class="alert alert-warning small border shadow-sm mb-3">
      Set a FlightGear host in <strong>Settings</strong> or <code class="text-info">?fgfs=127.0.0.1:5500</code>.
    </div>

    <div class="row g-3">
      <div class="col-md-6">
        <div class="card border shadow-sm h-100">
          <div class="card-body">
            <h3 class="h6">Reset</h3>
            <p class="small text-secondary mb-3">
              Triggers FlightGear’s <strong>reset</strong> command (re-init / reposition behaviour depends on aircraft
              and configuration).
            </p>
            <button
              type="button"
              class="btn btn-warning"
              :disabled="!canAct || busy"
              @click="sendFgCommand('reset')"
            >
              <span v-if="busy" class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true" />
              <i class="bi bi-arrow-counterclockwise me-1" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>
      </div>
      <div class="col-md-6">
        <div class="card border shadow-sm h-100 border-danger-subtle">
          <div class="card-body">
            <h3 class="h6">Exit</h3>
            <p class="small text-secondary mb-3">
              Triggers FlightGear’s <strong>exit</strong> command and shuts down the simulator.
            </p>
            <button type="button" class="btn btn-danger" :disabled="!canAct || busy" @click="sendFgCommand('exit')">
              <span v-if="busy" class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true" />
              <i class="bi bi-door-open me-1" aria-hidden="true" />
              Exit FlightGear
            </button>
          </div>
        </div>
      </div>
    </div>

    <p v-if="host" class="small text-secondary mt-3 mb-0">
      Host: <span class="font-monospace text-info">{{ host }}</span>
      <span v-if="isConnected" class="text-success ms-1">· PropertyListener connected</span>
      <span v-else class="text-warning ms-1">· not connected (one-shot WebSocket)</span>
    </p>
  </div>
</template>
