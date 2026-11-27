import { TestBed } from '@angular/core/testing';
import { createDemoProvider } from '@kinora/file-explorer-core';
import { FileExplorerComponent } from './file-explorer.component';

async function make(inputs: Record<string, unknown> = {}) {
  const fixture = TestBed.createComponent(FileExplorerComponent);
  fixture.componentRef.setInput('provider', createDemoProvider(20));
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  const settle = async () => { await fixture.whenStable(); await new Promise((r) => setTimeout(r, 0)); await fixture.whenStable(); };
  await settle();
  const el = fixture.nativeElement as HTMLElement;
  const grid = () => el.querySelector('[role="grid"]')!.textContent!;
  const row = (text: string) => [...el.querySelectorAll<HTMLElement>('[role="row"]')].find((r) => r.textContent!.includes(text))!;
  const button = (text: string) => [...el.querySelectorAll<HTMLElement>('button')].find((b) => b.textContent!.trim() === text || b.textContent!.includes(text))!;
  return { fixture, el, settle, grid, row, button };
}

describe('FileExplorerComponent', () => {
  it('lists, navigates, shows metadata, filters, and is read-only', async () => {
    const { el, settle, grid, row, button } = await make();
    expect(grid()).toContain('README.md');
    expect(el.textContent).not.toMatch(/upload|new file|delete/i);

    row('Documents').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await settle();
    expect(grid()).toContain('Q3-report.pdf');

    expect(row('Q3-report.pdf').querySelector('use')!.getAttribute('href')).toBe('#kfe-pdf-sm'); // icon by file type
    expect(document.getElementById('kfe-icon-sprite')).not.toBeNull();                          // sprite is in the page
    row('Q3-report.pdf').click();
    await settle();
    expect(el.querySelector('aside')!.textContent).toContain('Hot');

    button('Filters').click();
    await settle();
    button('PDF').click();
    await settle();
    expect(grid()).not.toContain('budget.xlsx');
    expect(grid()).toContain('Q3-report.pdf');
  });

  it('applies the custom theme class and mode', async () => {
    const { el } = await make({ themeClass: 'acme', mode: 'dark' });
    const root = el.querySelector('.kfe')!;
    expect(root.classList.contains('acme')).toBe(true);
    expect(root.getAttribute('data-kfe-mode')).toBe('dark');
  });

  it('pages large folders with Load more', async () => {
    const { settle, grid, button, el } = await make({ initialPath: 'Photos' });
    button('Load more').click();
    await settle();
    expect(grid()).toContain('IMG_1034.jpg');
    expect([...el.querySelectorAll('button')].some((b) => b.textContent === 'Load more')).toBe(false);
  });
});
