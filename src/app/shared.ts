import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-page-heading',
  standalone: true,
  template: `
    <div class="page-heading">
      <div>
        <p class="eyebrow">{{ eyebrow }}</p>
        <h1>{{ title }}</h1>
        <p class="subheading">{{ subtitle }}</p>
      </div>
      <ng-content />
    </div>
  `
})
export class PageHeadingComponent {
  @Input() title = '';
  @Input() subtitle = '';
  @Input() eyebrow: string | null = '';
}
