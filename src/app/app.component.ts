import { AsyncPipe, DatePipe, NgIf } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService, DataService } from './data.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NgIf, AsyncPipe, DatePipe],
  templateUrl: './app.component.html'
})
export class AppComponent {
  readonly auth = inject(AuthService);
  readonly data = inject(DataService);
  menuOpen = false;
  showNotifications = false;
  readonly today = new Date();

  get avatarInitial(): string {
    return this.auth.currentUser?.name.trim().charAt(0).toUpperCase() || '?';
  }

  get featuredGoal() {
    return this.data.snapshot().goals[0];
  }

  get featuredGoalProgress(): number {
    const goal = this.featuredGoal;
    return goal ? Math.min(100, Math.round(goal.saved / goal.target * 100)) : 0;
  }

  constructor(private readonly router: Router) {}

  get currentLabel(): string {
    const path = this.router.url.split('/')[1] || 'dashboard';
    const labels: Record<string, string> = {
      dashboard: 'Overview',
      transactions: 'Transactions',
      budgets: 'Budgets',
      goals: 'Savings goals',
      reports: 'Reports',
      login: 'Sign in'
    };

    return labels[path] || 'Overview';
  }

  logout(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }
}
