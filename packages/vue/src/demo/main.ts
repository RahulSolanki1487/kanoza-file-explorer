import { createApp, defineComponent, h, ref, watchEffect } from 'vue';
import { HttpFileProvider, createDemoProvider } from '@kanoza/file-explorer-core';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import '@kanoza/file-explorer-core/file-explorer.css';
import { FileExplorer } from '../lib';

// Add ?api=http://localhost:8081/api/files to the URL to browse a real backend instead of the sample data.
const api = new URLSearchParams(location.search).get('api');
const provider = api ? new HttpFileProvider({ baseUrl: api }) : createDemoProvider();
const Demo = defineComponent(() => {
  const mode = ref<'light' | 'dark' | 'auto'>((new URLSearchParams(location.search).get('mode') as 'light' | 'dark' | 'auto') ?? 'light');
  watchEffect(() => document.documentElement.setAttribute('data-bs-theme', mode.value === 'dark' ? 'dark' : 'light'));
  return () => h('div', { class: 'container py-4' }, [
    h('div', { class: 'd-flex align-items-center gap-3 mb-3' }, [
      h('h1', { class: 'h4 m-0' }, 'File Explorer (Vue)'),
      h('select', { class: 'form-select form-select-sm w-auto', 'aria-label': 'Theme mode', value: mode.value, onChange: (e: Event) => (mode.value = (e.target as HTMLSelectElement).value as typeof mode.value) },
        ['light', 'dark', 'auto'].map((m) => h('option', { value: m }, m[0].toUpperCase() + m.slice(1)))),
    ]),
    h(FileExplorer, { provider, mode: mode.value }),
  ]);
});
createApp(Demo).mount('#app');
