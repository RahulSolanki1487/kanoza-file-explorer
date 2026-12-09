import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ExplorerState, FileExplorerStore } from '@kanoza/file-explorer-core';

@Component({
  selector: 'kfe-tree-node',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="treeitem" [attr.aria-expanded]="expanded()">
      <div class="kfe-tree-node" [style.padding-left.px]="depth() * 14 + 4" [attr.aria-selected]="state().path === path()">
        <button class="btn btn-sm p-0 border-0" [attr.aria-label]="expanded() ? 'Collapse' : 'Expand'" (click)="store().toggleExpand(path())">
          <i class="bi" [class.bi-chevron-down]="expanded()" [class.bi-chevron-right]="!expanded()"></i>
        </button>
        <span class="text-truncate" (click)="store().navigate(path())"><svg class="kfe-icon" width="16" height="16" aria-hidden="true"><use href="#kfe-folder-sm" /></svg> {{ name() }}</span>
      </div>
      @if (expanded()) {
        @for (c of children(); track c.path) {
          <kfe-tree-node [store]="store()" [state]="state()" [path]="c.path" [name]="c.name" [depth]="depth() + 1" />
        }
      }
    </div>
  `,
})
export class TreeNodeComponent {
  readonly store = input.required<FileExplorerStore>();
  readonly state = input.required<ExplorerState>();
  readonly path = input.required<string>();
  readonly name = input.required<string>();
  readonly depth = input(0);
  protected readonly expanded = computed(() => this.state().expanded.includes(this.path()));
  protected readonly children = computed(() => this.state().treeChildren[this.path()] ?? []);
}
