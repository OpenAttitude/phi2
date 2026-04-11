import { usePhiWidgetDockStore } from '@/stores/phiWidgetDockStore';
import { onMounted, onUnmounted, type Component } from 'vue';

/**
 * Registers a Vue component in the app-shell widget dock for the lifetime of the caller component.
 */
export function usePhiWidgetDockItem(opts: {
  id: string;
  order?: number;
  component: Component;
  props?: Record<string, unknown>;
}): void {
  const store = usePhiWidgetDockStore();
  onMounted(() => {
    store.register({
      id: opts.id,
      order: opts.order ?? 0,
      component: opts.component,
      props: opts.props,
    });
  });
  onUnmounted(() => {
    store.unregister(opts.id);
  });
}
