import { onBeforeUnmount, shallowRef, type ShallowRef } from 'vue';
import type { ExplorerState, FileExplorerStore } from '@kinora/file-explorer-core';

/** Bridges the framework-neutral store into a Vue ref. */
export function useExplorerState(store: FileExplorerStore): ShallowRef<ExplorerState> {
  const state = shallowRef(store.state);
  const off = store.subscribe((s) => { state.value = s; });
  onBeforeUnmount(off);
  return state;
}
