<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  FileExplorerStore, breadcrumbs, formatDate, formatSize, hasActiveFilters, installFileIcons, parentPath,
  type FileItem, type FileProvider, type IconRegistry, type ModifiedWithin, type SortKey,
} from '@kinora/file-explorer-core';
import { useExplorerState } from './useExplorerStore';
import TreeNode from './TreeNode.vue';
import ItemIcon from './ItemIcon.vue';

const props = withDefaults(defineProps<{
  provider: FileProvider;
  /** CSS class that supplies the --kfe-* tokens. Default: the built-in Outlook theme. */
  themeClass?: string;
  mode?: 'light' | 'dark' | 'auto';
  initialPath?: string;
  rootName?: string;
  icons?: IconRegistry;
  height?: string;
}>(), { themeClass: 'kfe-theme-outlook', mode: 'light', initialPath: '', rootName: 'Root', height: '600px' });
const emit = defineEmits<{ (e: 'select', item: FileItem | null): void }>();

const MODIFIED: { value: ModifiedWithin; label: string }[] = [
  { value: 'any', label: 'Any time' }, { value: 'today', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' }, { value: '30d', label: 'Last 30 days' }, { value: '1y', label: 'Last year' },
];
const SIZES: { label: string; min?: number; max?: number }[] = [
  { label: 'Any size' }, { label: 'Under 1 MB', max: 1048576 },
  { label: '1 – 10 MB', min: 1048576, max: 10485760 }, { label: 'Over 10 MB', min: 10485760 },
];

const store = new FileExplorerStore({ provider: props.provider, initialPath: props.initialPath, icons: props.icons });
const state = useExplorerState(store);
const showFilters = ref(false), showTree = ref(false), showDetails = ref(false);

onMounted(() => { installFileIcons(); void store.init(); });
onBeforeUnmount(() => store.dispose());
watch(() => state.value.selected, (s) => emit('select', s));

const crumbs = () => breadcrumbs(state.value.path, props.rootName);
const sizeIndex = () => Math.max(SIZES.findIndex((s) => s.min === state.value.filters.minSize && s.max === state.value.filters.maxSize), 0);
const sortMark = (key: SortKey) => state.value.sort.key === key ? (state.value.sort.direction === 'asc' ? ' ▲' : ' ▼') : '';
const filtersActive = () => hasActiveFilters(state.value.filters);
function pick(item: FileItem) { void store.select(item); showDetails.value = true; }
function open(item: FileItem) { void store.open(item); if (!item.isFolder) showDetails.value = true; }
function rowKey(e: KeyboardEvent, item: FileItem) {
  if (e.key === 'Enter') open(item);
  else if (e.key === ' ') { e.preventDefault(); pick(item); }
  else if (e.key === 'Backspace') void store.navigate(parentPath(state.value.path));
}
function toggleKind(kind: string) {
  const kinds = state.value.filters.kinds as string[];
  store.setFilters({ kinds: (kinds.includes(kind) ? kinds.filter((k) => k !== kind) : [...kinds, kind]) as never });
}
function detailRows(item: FileItem): [string, string | undefined][] {
  const rule = store.icons.ruleFor(item);
  return [['Path', item.path], ['Type', item.isFolder ? 'Folder' : rule.label], ['Content type', item.contentType],
    ['Size', formatSize(item.size)], ['Modified', formatDate(item.modified)], ['Created', formatDate(item.created)],
    ...Object.entries(item.metadata ?? {})];
}
</script>

<template>
  <div :class="['kfe', themeClass]" :data-kfe-mode="mode" :style="{ height }" role="application" aria-label="File explorer">
    <div class="kfe-toolbar">
      <button class="btn btn-sm btn-outline-secondary" aria-label="Up one level" :disabled="state.path === ''" @click="store.navigate(parentPath(state.path))"><i class="bi bi-arrow-up" /></button>
      <button class="btn btn-sm btn-outline-secondary" aria-label="Refresh" @click="store.refresh()"><i class="bi bi-arrow-clockwise" /></button>
      <button class="btn btn-sm btn-outline-secondary kfe-panel-toggle" aria-label="Folders" :aria-pressed="showTree" @click="showTree = !showTree"><i class="bi bi-diagram-3" /></button>
      <nav class="kfe-breadcrumbs" aria-label="Breadcrumb">
        <span v-for="(c, i) in crumbs()" :key="c.path">
          <template v-if="i > 0"> / </template>
          <a v-if="i < crumbs().length - 1" href="#" @click.prevent="store.navigate(c.path)">{{ c.name }}</a>
          <strong v-else>{{ c.name }}</strong>
        </span>
      </nav>
      <input class="form-control form-control-sm" style="max-width: 220px" type="search" placeholder="Search files" aria-label="Search files" :value="state.query" @input="store.setQuery(($event.target as HTMLInputElement).value)" />
      <button :class="['btn btn-sm', filtersActive() ? 'btn-primary' : 'btn-outline-secondary']" :aria-pressed="showFilters" @click="showFilters = !showFilters"><i class="bi bi-funnel" /> Filters</button>
      <div class="btn-group btn-group-sm" role="group" aria-label="View">
        <button :class="['btn btn-outline-secondary', { active: state.view === 'details' }]" aria-label="Details view" @click="store.setView('details')"><i class="bi bi-list-ul" /></button>
        <button :class="['btn btn-outline-secondary', { active: state.view === 'grid' }]" aria-label="Grid view" @click="store.setView('grid')"><i class="bi bi-grid" /></button>
      </div>
      <button class="btn btn-sm btn-outline-secondary kfe-panel-toggle" aria-label="Details" :aria-pressed="showDetails" @click="showDetails = !showDetails"><i class="bi bi-info-circle" /></button>
    </div>

    <div v-if="showFilters" class="kfe-filters" role="group" aria-label="Filters">
      <button v-for="r in store.icons.filterableRules()" :key="r.kind" class="kfe-chip" :aria-pressed="state.filters.kinds.includes(r.kind)" @click="toggleKind(r.kind)">{{ r.label }}</button>
      <select class="form-select form-select-sm w-auto" aria-label="Modified" :value="state.filters.modifiedWithin" @change="store.setFilters({ modifiedWithin: ($event.target as HTMLSelectElement).value as ModifiedWithin })">
        <option v-for="m in MODIFIED" :key="m.value" :value="m.value">{{ m.label }}</option>
      </select>
      <select class="form-select form-select-sm w-auto" aria-label="Size" :value="sizeIndex()" @change="(() => { const s = SIZES[Number(($event.target as HTMLSelectElement).value)]; store.setFilters({ minSize: s.min, maxSize: s.max }); })()">
        <option v-for="(s, i) in SIZES" :key="s.label" :value="i">{{ s.label }}</option>
      </select>
      <button class="btn btn-sm btn-link" @click="store.clearFilters()">Clear</button>
    </div>

    <div class="kfe-body">
      <div :class="['kfe-tree', { 'kfe-open': showTree }]" role="tree" aria-label="Folders">
        <TreeNode :store="store" :state="state" path="" :name="rootName" :depth="0" />
      </div>

      <div class="kfe-list" :aria-busy="state.loading">
        <div v-if="state.error" class="kfe-error" role="alert">{{ state.error }} <button class="btn btn-sm btn-link" @click="store.refresh()">Retry</button></div>
        <div v-if="!state.error && !state.loading && state.visibleItems.length === 0" class="p-4 text-center" style="color: var(--kfe-text-muted)">
          <template v-if="state.query || filtersActive()">No matching files. <button class="btn btn-link btn-sm" @click="store.setQuery(''); store.clearFilters()">Clear search and filters</button></template>
          <template v-else>This folder is empty.</template>
        </div>
        <div v-if="state.view === 'details'" role="grid">
          <div v-if="state.visibleItems.length" class="kfe-row kfe-row-head" role="row">
            <button class="btn btn-link btn-sm p-0 text-start text-reset" @click="store.setSort('name')">Name{{ sortMark('name') }}</button>
            <button class="btn btn-link btn-sm p-0 text-start text-reset" @click="store.setSort('size')">Size{{ sortMark('size') }}</button>
            <button class="btn btn-link btn-sm p-0 text-start text-reset" @click="store.setSort('modified')">Modified{{ sortMark('modified') }}</button>
          </div>
          <div v-for="item in state.visibleItems" :key="item.path" class="kfe-row" role="row" tabindex="0" :aria-selected="state.selected?.path === item.path"
            @click="pick(item)" @dblclick="open(item)" @keydown="rowKey($event, item)">
            <span class="kfe-name" :title="item.path"><ItemIcon :item="item" :icons="store.icons" :size="24" />{{ item.name }}</span>
            <span>{{ formatSize(item.size) }}</span>
            <span>{{ formatDate(item.modified) }}</span>
          </div>
        </div>
        <div v-else class="kfe-grid">
          <div v-for="item in state.visibleItems" :key="item.path" class="kfe-tile" tabindex="0" role="button" :aria-selected="state.selected?.path === item.path"
            :style="state.selected?.path === item.path ? { background: 'var(--kfe-selected)' } : undefined"
            @click="pick(item)" @dblclick="open(item)" @keydown="rowKey($event, item)">
            <ItemIcon :item="item" :icons="store.icons" :size="48" /><div class="text-truncate" :title="item.name">{{ item.name }}</div>
          </div>
        </div>
        <div v-if="state.loading" class="p-3 text-center"><span class="spinner-border spinner-border-sm" role="status" aria-label="Loading" /></div>
        <div v-if="state.nextToken && !state.loading" class="p-3 text-center"><button class="btn btn-sm btn-outline-primary" @click="store.loadMore()">Load more</button></div>
      </div>

      <aside :class="['kfe-details', { 'kfe-open': showDetails }]" aria-label="Details">
        <template v-if="state.selected">
          <div class="d-flex align-items-center gap-2"><ItemIcon :item="state.selected" :icons="store.icons" :size="40" /><strong class="text-break">{{ state.selected.name }}</strong></div>
          <dl><template v-for="[k, v] in detailRows(state.selected)" :key="k"><div v-if="v"><dt>{{ k }}</dt><dd>{{ v }}</dd></div></template></dl>
        </template>
        <p v-else style="color: var(--kfe-text-muted)">Select a file to see its details.</p>
      </aside>
    </div>
  </div>
</template>
