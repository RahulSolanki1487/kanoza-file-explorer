<script setup lang="ts">
import { computed } from 'vue';
import type { ExplorerState, FileExplorerStore } from '@kinora/file-explorer-core';
const props = defineProps<{ store: FileExplorerStore; state: ExplorerState; path: string; name: string; depth: number }>();
const expanded = computed(() => props.state.expanded.includes(props.path));
const children = computed(() => props.state.treeChildren[props.path] ?? []);
</script>
<template>
  <div role="treeitem" :aria-expanded="expanded">
    <div class="kfe-tree-node" :style="{ paddingLeft: depth * 14 + 4 + 'px' }" :aria-selected="state.path === path">
      <button class="btn btn-sm p-0 border-0" :aria-label="expanded ? 'Collapse' : 'Expand'" @click="store.toggleExpand(path)">
        <i :class="['bi', expanded ? 'bi-chevron-down' : 'bi-chevron-right']" />
      </button>
      <span class="text-truncate" @click="store.navigate(path)"><svg class="kfe-icon" width="16" height="16" aria-hidden="true"><use href="#kfe-folder-sm" /></svg> {{ name }}</span>
    </div>
    <template v-if="expanded">
      <TreeNode v-for="c in children" :key="c.path" :store="store" :state="state" :path="c.path" :name="c.name" :depth="depth + 1" />
    </template>
  </div>
</template>
