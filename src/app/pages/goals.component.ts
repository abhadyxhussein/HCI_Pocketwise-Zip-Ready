import { CurrencyPipe, DatePipe, NgFor, NgIf } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DataService } from '../data.service';
import { Goal } from '../models';
import { PageHeadingComponent } from '../shared';

@Component({
  selector: 'app-goals',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, NgFor, NgIf, ReactiveFormsModule, PageHeadingComponent],
  templateUrl: './goals.component.html'
})
export class GoalsComponent {
  private readonly fb = inject(FormBuilder);
  readonly data = inject(DataService);

  formOpen = false;
  contributionOpen = false;
  editingId = '';
  selected: Goal | null = null;

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(50)]],
    target: [null as number | null, [Validators.required, Validators.min(1)]],
    saved: [0],
    due: [this.defaultDueDate(), Validators.required],
    icon: ['✳']
  });

  readonly contributionForm = this.fb.nonNullable.group({
    amount: [null as number | null, [Validators.required, Validators.min(1)]]
  });

  get goals() {
    return this.data.snapshot().goals;
  }

  get totalSaved(): number {
    return this.goals.reduce((total, goal) => total + goal.saved, 0);
  }

  progress(goal: Goal): number {
    return Math.min(100, Math.round(goal.saved / goal.target * 100));
  }

  remaining(goal: Goal): number {
    return Math.max(0, goal.target - goal.saved);
  }

  startNew(): void {
    this.editingId = '';
    this.form.reset({
      title: '',
      target: null,
      saved: 0,
      due: this.defaultDueDate(),
      icon: '✳'
    });
    this.formOpen = true;
  }

  edit(goal: Goal): void {
    this.editingId = goal.id;
    this.form.setValue({
      title: goal.title,
      target: goal.target,
      saved: goal.saved,
      due: goal.due,
      icon: goal.icon
    });
    this.formOpen = true;
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.data.saveGoal({
      ...value,
      target: Number(value.target),
      saved: Number(value.saved)
    }, this.editingId || undefined);

    this.formOpen = false;
  }

  contribute(): void {
    if (this.contributionForm.invalid || !this.selected) {
      this.contributionForm.markAllAsTouched();
      return;
    }

    const amount = Number(this.contributionForm.controls.amount.value);
    this.data.addToGoal(this.selected.id, amount);
    this.contributionOpen = false;
    this.contributionForm.reset({ amount: null });
  }

  remove(id: string): void {
    this.data.deleteGoal(id);
  }

  private defaultDueDate(): string {
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 180);
    return dueDate.toISOString().slice(0, 10);
  }
}
