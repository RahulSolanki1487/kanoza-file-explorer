<script setup lang="ts">
import { computed } from 'vue';
import type { FileItem, IconRegistry } from '@kanoza/file-explorer-core';
const props = defineProps<{ item: FileItem; icons: IconRegistry; size: number }>();
const href = computed(() => props.icons.iconHref(props.item, props.size));
</script>
<template><svg class="kfe-icon" :width="size" :height="size" aria-hidden="true" focusable="false"><use :href="href" /></svg></template>
