import { CurrencyPipe, DatePipe, DecimalPipe, NgFor, NgIf, UpperCasePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService, DataService } from '../data.service';
import { PageHeadingComponent } from '../shared';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    NgFor,
    NgIf,
    UpperCasePipe,
    RouterLink,
    PageHeadingComponent
  ],
  templateUrl: './dashboard.component.html'
})
export class DashboardComponent {
  readonly data = inject(DataService);
  private readonly auth = inject(AuthService);
  readonly today = new Date();

  get firstName(): string {
    return this.auth.currentUser?.name.trim().split(/\s+/)[0] || 'there';
  }

  get isNewAccount(): boolean {
    const accountData = this.data.snapshot();
    return accountData.entries.length === 0
      && accountData.budgets.length === 0
      && accountData.goals.length === 0;
  }

  private get monthKey(): string {
    const month = String(this.today.getMonth() + 1).padStart(2, '0');
    return `${this.today.getFullYear()}-${month}`;
  }

  get chartYear(): number {
    return this.today.getFullYear();
  }

  get entries() {
    return this.data.snapshot().entries.filter(entry => entry.date.startsWith(this.monthKey));
  }

  get recent() {
    return [...this.data.snapshot().entries]
      .sort((first, second) => second.date.localeCompare(first.date))
      .slice(0, 4);
  }

  private monthlyTotals(type: 'income' | 'expense'): number[] {
    const allEntries = this.data.snapshot().entries;

    return Array.from({ length: 12 }, (_, monthIndex) => {
      const month = String(monthIndex + 1).padStart(2, '0');
      const monthPrefix = `${this.chartYear}-${month}`;

      return allEntries
        .filter(entry => entry.type === type && entry.date.startsWith(monthPrefix))
        .reduce((sum, entry) => sum + entry.amount, 0);
    });
  }

  private linePath(values: number[]): string {
    const max = Math.max(50000, ...values);

    return values
      .map((value, index) => {
        const x = (index * 700) / 11;
        const y = 200 - (value / max) * 170;
        const command = index === 0 ? 'M' : 'L';

        return `${command} ${x} ${y}`;
      })
      .join(' ');
  }

  get incomePath(): string {
    return this.linePath(this.monthlyTotals('income'));
  }

  get incomeArea(): string {
    return `${this.incomePath} L 700 210 L 0 210 Z`;
  }

  get expensePath(): string {
    return this.linePath(this.monthlyTotals('expense'));
  }

  get income(): number {
    return this.entries
      .filter(entry => entry.type === 'income')
      .reduce((sum, entry) => sum + entry.amount, 0);
  }

  get expense(): number {
    return this.entries
      .filter(entry => entry.type === 'expense')
      .reduce((sum, entry) => sum + entry.amount, 0);
  }

  get balance(): number {
    return this.income - this.expense;
  }

  iconFor(category: string): string {
    const icons: Record<string, string> = {
      Housing: '⌂',
      'Food & dining': '♨',
      Transport: '↗',
      Utilities: '⌁',
      Shopping: '◇'
    };

    return icons[category] || '•';
  }

  get categories() {
    const categoryColors: Record<string, string> = {
      Housing: '#718b78',
      'Food & dining': '#e6a26d',
      Transport: '#8192bc',
      Utilities: '#bd9dc2',
      Shopping: '#d88379'
    };

    return this.data.snapshot().budgets.map(budget => {
      const categoryExpenses = this.entries
        .filter(entry => entry.category === budget.category && entry.type === 'expense')
        .reduce((sum, entry) => sum + entry.amount, 0);

      return {
        name: budget.category,
        value: categoryExpenses,
        color: categoryColors[budget.category] || budget.color
      };
    });
  }

  get donutStyle(): string {
    const spendingCategories = this.categories.filter(category => category.value > 0);
    const totalSpending = spendingCategories.reduce((sum, category) => sum + category.value, 0);

    if (totalSpending === 0) return 'conic-gradient(#e9ede8 0 100%)';

    let currentPercent = 0;
    const colorStops = spendingCategories.map(category => {
      const startPercent = currentPercent;
      currentPercent += (category.value / totalSpending) * 100;

      return `${category.color} ${startPercent}% ${currentPercent}%`;
    });

    return `conic-gradient(${colorStops.join(', ')})`;
  }

  get budgetProgress() {
    return this.data.snapshot().budgets.slice(0, 4).map(budget => {
      const amountSpent = this.entries
        .filter(entry => entry.category === budget.category && entry.type === 'expense')
        .reduce((sum, entry) => sum + entry.amount, 0);

      return {
        ...budget,
        spent: amountSpent,
        percent: Math.min(100, Math.round(amountSpent / budget.limit * 100))
      };
    });
  }
}
