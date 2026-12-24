import { CurrencyPipe, DatePipe, NgFor, NgIf } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { DataService } from '../data.service';
import { Entry, EntryType } from '../models';
import { PageHeadingComponent } from '../shared';

@Component({
  selector: 'app-transactions',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    NgFor,
    NgIf,
    ReactiveFormsModule,
    FormsModule,
    PageHeadingComponent
  ],
  templateUrl: './transactions.component.html'
})
export class TransactionsComponent {
  private readonly fb = inject(FormBuilder);
  readonly data = inject(DataService);

  query = '';
  typeFilter = 'all';
  categoryFilter = 'all';
  formOpen = false;
  editingId = '';

  readonly categories = [
    'Housing',
    'Food & dining',
    'Transport',
    'Utilities',
    'Shopping',
    'Health',
    'Entertainment',
    'Salary',
    'Side income'
  ];

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(60)]],
    amount: [null as number | null, [Validators.required, Validators.min(1)]],
    type: ['expense' as EntryType, Validators.required],
    category: ['Food & dining', Validators.required],
    date: [this.todayAsDate(), Validators.required],
    recurring: [false]
  });

  constructor(route: ActivatedRoute) {
    if (route.snapshot.queryParamMap.has('add')) this.startNew();
  }

  get entries() {
    return this.data.snapshot().entries;
  }

  get income(): number {
    return this.entries
      .filter(entry => entry.type === 'income')
      .reduce((total, entry) => total + entry.amount, 0);
  }

  get expense(): number {
    return this.entries
      .filter(entry => entry.type === 'expense')
      .reduce((total, entry) => total + entry.amount, 0);
  }

  get filtered() {
    const searchText = this.query.trim().toLowerCase();

    return this.entries.filter(entry => {
      const matchesType = this.typeFilter === 'all' || entry.type === this.typeFilter;
      const matchesCategory = this.categoryFilter === 'all' || entry.category === this.categoryFilter;
      const matchesSearch = `${entry.title} ${entry.category}`
        .toLowerCase()
        .includes(searchText);

      return matchesType && matchesCategory && matchesSearch;
    });
  }

  startNew(): void {
    this.editingId = '';
    this.form.reset({
      title: '',
      amount: null,
      type: 'expense',
      category: 'Food & dining',
      date: this.todayAsDate(),
      recurring: false
    });
    this.formOpen = true;
  }

  edit(entry: Entry): void {
    this.editingId = entry.id;
    this.form.setValue({
      title: entry.title,
      amount: entry.amount,
      type: entry.type,
      category: entry.category,
      date: entry.date,
      recurring: entry.recurring
    });
    this.formOpen = true;
  }

  close(): void {
    this.formOpen = false;
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const entry = { ...value, amount: Number(value.amount) };

    if (this.editingId) {
      this.data.editEntry(this.editingId, entry);
    } else {
      this.data.addEntry(entry);
    }

    this.close();
  }

  remove(id: string): void {
    this.data.deleteEntry(id);
  }

  private todayAsDate(): string {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }
}
