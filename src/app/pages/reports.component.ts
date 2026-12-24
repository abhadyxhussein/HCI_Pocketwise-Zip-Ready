import { CurrencyPipe, NgFor, NgIf } from '@angular/common';
import { Component, inject } from '@angular/core';
import { DataService } from '../data.service';
import { PageHeadingComponent } from '../shared';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CurrencyPipe, NgFor, NgIf, PageHeadingComponent],
  templateUrl: './reports.component.html'
})
export class ReportsComponent {
  readonly data = inject(DataService);
  readonly today = new Date();

  private get monthKey(): string {
    const month = String(this.today.getMonth() + 1).padStart(2, '0');
    return `${this.today.getFullYear()}-${month}`;
  }

  get monthName(): string {
    return this.today.toLocaleString(undefined, { month: 'long' });
  }

  get monthShort(): string {
    return this.today.toLocaleString(undefined, { month: 'short' }).toUpperCase();
  }

  get year(): number {
    return this.today.getFullYear();
  }

  get entries() {
    return this.data.snapshot().entries
      .filter(entry => entry.date.startsWith(this.monthKey));
  }

  get hasTransactions(): boolean {
    return this.entries.length > 0;
  }

  get income(): number {
    return this.entries
      .filter(entry => entry.type === 'income')
      .reduce((total, entry) => total + entry.amount, 0);
  }

  get expenses(): number {
    return this.entries
      .filter(entry => entry.type === 'expense')
      .reduce((total, entry) => total + entry.amount, 0);
  }

  get saved(): number {
    return this.data.snapshot().goals
      .reduce((total, goal) => total + goal.saved, 0);
  }

  get goalProgress(): number {
    const goals = this.data.snapshot().goals;
    const totalTarget = goals.reduce((total, goal) => total + goal.target, 0);

    return totalTarget === 0 ? 0 : Math.round(this.saved / totalTarget * 100);
  }

  get budgetLeft(): number {
    const budgets = this.data.snapshot().budgets;
    const totalLimit = budgets.reduce((total, budget) => total + budget.limit, 0);
    const totalSpent = budgets.reduce((total, budget) => total + this.spent(budget.category), 0);

    return Math.max(0, totalLimit - totalSpent);
  }

  get insight(): string {
    if (!this.hasTransactions) {
      return 'Add an income or expense to see a personal cash-flow insight here.';
    }

    const currency = new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: 'EGP',
      maximumFractionDigits: 0
    });

    if (this.income >= this.expenses) {
      const difference = currency.format(this.income - this.expenses);
      return `Income is ${difference} above expenses this month.`;
    }

    const difference = currency.format(this.expenses - this.income);
    return `Expenses are ${difference} above income this month.`;
  }

  spent(category: string): number {
    return this.entries
      .filter(entry => entry.type === 'expense' && entry.category === category)
      .reduce((total, entry) => total + entry.amount, 0);
  }

  get monthly() {
    const largestTotal = Math.max(this.income, this.expenses, 1);

    return [
      {
        label: 'Income',
        value: this.income,
        percent: this.income / largestTotal * 100,
        income: true
      },
      {
        label: 'Expenses',
        value: this.expenses,
        percent: this.expenses / largestTotal * 100,
        income: false
      }
    ];
  }

  get variance() {
    return this.data.snapshot().budgets.map(budget => {
      const amountSpent = this.spent(budget.category);

      return {
        ...budget,
        spent: amountSpent,
        percent: Math.min(100, Math.round(amountSpent / budget.limit * 100))
      };
    });
  }

  download(): void {
    const report = JSON.stringify(this.data.snapshot(), null, 2);
    const blob = new Blob([report], { type: 'application/json' });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = downloadUrl;
    link.download = `pocketwise-report-${this.monthKey}.json`;
    link.click();
    URL.revokeObjectURL(downloadUrl);
  }
}
