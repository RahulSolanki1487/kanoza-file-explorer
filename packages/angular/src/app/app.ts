import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { createDemoProvider } from '@kinora/file-explorer-core';
import { FileExplorerComponent } from '../lib';

@Component({
  selector: 'app-root',
  imports: [FileExplorerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container py-4" [attr.data-bs-theme]="mode() === 'dark' ? 'dark' : null">
      <div class="d-flex align-items-center gap-3 mb-3">
        <h1 class="h4 m-0">File Explorer (Angular)</h1>
        <select class="form-select form-select-sm w-auto" aria-label="Theme mode" (change)="mode.set($any($event.target).value)">
          <option value="light">Light</option><option value="dark">Dark</option><option value="auto">Auto</option>
        </select>
      </div>
      <kfe-file-explorer [provider]="provider" [mode]="mode()" />
    </div>
  `,
})
export class App {
  protected readonly provider = createDemoProvider();
  protected readonly mode = signal<'light' | 'dark' | 'auto'>('light');
}
