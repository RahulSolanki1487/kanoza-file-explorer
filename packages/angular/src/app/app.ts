import { ChangeDetectionStrategy, Component, effect, signal } from '@angular/core';
import { HttpFileProvider, createDemoProvider } from '@kanoza/file-explorer-core';
import { FileExplorerComponent } from '../lib';

@Component({
  selector: 'app-root',
  imports: [FileExplorerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container py-4">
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
  constructor() {
    effect(() => document.documentElement.setAttribute('data-bs-theme', this.mode() === 'dark' ? 'dark' : 'light'));
  }
  // Add ?api=http://localhost:8081/api/files to the URL to browse a real backend instead of the sample data.
  private readonly api = new URLSearchParams(location.search).get('api');
  protected readonly provider = this.api ? new HttpFileProvider({ baseUrl: this.api }) : createDemoProvider();
  protected readonly mode = signal<'light' | 'dark' | 'auto'>((new URLSearchParams(location.search).get('mode') as 'light' | 'dark' | 'auto') ?? 'light');
}
