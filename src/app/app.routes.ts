import { inject } from '@angular/core';
import { CanActivateFn, Routes, Router } from '@angular/router';
import { AuthService } from './data.service';
import { BudgetsComponent } from './pages/budgets.component';
import { DashboardComponent } from './pages/dashboard.component';
import { GoalsComponent } from './pages/goals.component';
import { LoginComponent } from './pages/login.component';
import { ReportsComponent } from './pages/reports.component';
import { TransactionsComponent } from './pages/transactions.component';

const requireAccount: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.isLoggedIn || router.parseUrl('/login');
};

const guestOnly: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.isLoggedIn ? router.parseUrl('/dashboard') : true;
};

export const routes: Routes = [
  { path: 'login', component: LoginComponent, canActivate: [guestOnly] },
  { path: 'dashboard', component: DashboardComponent, canActivate: [requireAccount] },
  { path: 'transactions', component: TransactionsComponent, canActivate: [requireAccount] },
  { path: 'budgets', component: BudgetsComponent, canActivate: [requireAccount] },
  { path: 'goals', component: GoalsComponent, canActivate: [requireAccount] },
  { path: 'reports', component: ReportsComponent, canActivate: [requireAccount] },
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: '**', redirectTo: 'dashboard' }
];
