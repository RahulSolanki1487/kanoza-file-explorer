<script setup lang="ts">
import { computed } from 'vue';
import type { FileItem, IconRegistry } from '@kinora/file-explorer-core';
const props = defineProps<{ item: FileItem; icons: IconRegistry }>();
const rule = computed(() => props.icons.ruleFor(props.item));
</script>
<template><i :class="['bi', rule.icon, 'kfe-icon', item.isFolder ? 'kfe-folder-icon' : `text-${rule.color}`]" aria-hidden="true" /></template>
