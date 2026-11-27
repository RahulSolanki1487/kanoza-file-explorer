import { mount, flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { createDemoProvider } from '@kinora/file-explorer-core';
import FileExplorer from './FileExplorer.vue';

const settle = async () => { await flushPromises(); await new Promise((r) => setTimeout(r, 0)); await flushPromises(); };
const gridText = (w: ReturnType<typeof mount>) => w.find('[role="grid"]').text();

describe('FileExplorer (Vue)', () => {
  it('lists, navigates, filters and shows metadata; stays read-only', async () => {
    const w = mount(FileExplorer, { props: { provider: createDemoProvider() } });
    await settle();
    expect(gridText(w)).toContain('README.md');
    expect(w.text()).not.toMatch(/upload|new file|delete/i);

    await w.findAll('[role="row"]').find((r) => r.text().includes('Documents'))!.trigger('dblclick');
    await settle();
    expect(gridText(w)).toContain('Q3-report.pdf');

    const pdfRow = w.findAll('[role="row"]').find((r) => r.text().includes('Q3-report.pdf'))!;
    expect(pdfRow.find('use').attributes('href')).toBe('#kfe-pdf-sm');   // icon chosen by file type
    expect(document.getElementById('kfe-icon-sprite')).not.toBeNull();   // sprite is in the page
    await pdfRow.trigger('click');
    await settle();
    expect(w.find('aside').text()).toContain('Hot');

    await w.findAll('button').find((b) => b.text().includes('Filters'))!.trigger('click');
    await w.findAll('.kfe-chip').find((b) => b.text() === 'PDF')!.trigger('click');
    expect(gridText(w)).not.toContain('budget.xlsx');
    expect(gridText(w)).toContain('Q3-report.pdf');
  });

  it('applies custom theme class and mode', () => {
    const w = mount(FileExplorer, { props: { provider: createDemoProvider(), themeClass: 'acme', mode: 'dark' } });
    expect(w.classes()).toContain('acme');
    expect(w.attributes('data-kfe-mode')).toBe('dark');
  });

  it('pages large folders with Load more', async () => {
    const w = mount(FileExplorer, { props: { provider: createDemoProvider(20), initialPath: 'Photos' } });
    await settle();
    await w.findAll('button').find((b) => b.text() === 'Load more')!.trigger('click');
    await settle();
    expect(gridText(w)).toContain('IMG_1034.jpg');
    expect(w.findAll('button').some((b) => b.text() === 'Load more')).toBe(false);
  });
});
