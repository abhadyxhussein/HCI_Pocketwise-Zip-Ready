import { CurrencyPipe, NgFor, NgIf } from "@angular/common";
import { Component, inject } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { DataService } from "../data.service";
import { Budget } from "../models";
import { PageHeadingComponent } from "../shared";

@Component({
  selector: "app-budgets",
  standalone: true,
  imports: [
    CurrencyPipe,
    NgFor,
    NgIf,
    ReactiveFormsModule,
    PageHeadingComponent,
  ],
  templateUrl: "./budgets.component.html",
})
export class BudgetsComponent {
  private readonly fb = inject(FormBuilder);
  readonly data = inject(DataService);

  formOpen = false;
  editingId = "";

  readonly categories = [
    "Housing",
    "Food & dining",
    "Transport",
    "Utilities",
    "Shopping",
    "Health",
    "Entertainment",
    "Family",
  ];

  readonly form = this.fb.nonNullable.group({
    category: ["Food & dining", Validators.required],
    limit: [null as number | null, [Validators.required, Validators.min(1)]],
  });

  get budgets() {
    return this.data.snapshot().budgets;
  }

  get totalLimit(): number {
    return this.budgets.reduce((total, budget) => total + budget.limit, 0);
  }

  get totalSpent(): number {
    return this.budgets.reduce(
      (total, budget) => total + this.spent(budget.category),
      0,
    );
  }

  get remaining(): number {
    return Math.max(0, this.totalLimit - this.totalSpent);
  }

  spent(category: string): number {
    return this.data
      .snapshot()
      .entries.filter(
        (entry) => entry.category === category && entry.type === "expense",
      )
      .reduce((total, entry) => total + entry.amount, 0);
  }

  progress(budget: Budget): number {
    return Math.min(
      100,
      Math.round((this.spent(budget.category) / budget.limit) * 100),
    );
  }

  left(budget: Budget): number {
    return Math.max(0, budget.limit - this.spent(budget.category));
  }

  iconFor(category: string): string {
    const icons: Record<string, string> = {
      Housing: "⌂",
      "Food & dining": "♨",
      Transport: "↗",
      Utilities: "⌁",
      Shopping: "◇",
      Health: "♡",
      Entertainment: "♫",
    };

    return icons[category] || "✳";
  }

  startNew(): void {
    this.editingId = "";
    this.form.reset({ category: "Food & dining", limit: null });
    this.formOpen = true;
  }

  edit(budget: Budget): void {
    this.editingId = budget.id;
    this.form.setValue({ category: budget.category, limit: budget.limit });
    this.formOpen = true;
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const categoryAlreadyExists = this.budgets.some(
      (budget) =>
        budget.category === value.category && budget.id !== this.editingId,
    );

    if (categoryAlreadyExists) {
      this.form.controls.category.setErrors({ duplicate: true });
      return;
    }

    const existingColor = this.budgets.find(
      (budget) => budget.id === this.editingId,
    )?.color;
    const newColors = ["#8192bc", "#d88379", "#bd9dc2", "#e6a26d"];
    const color =
      existingColor || newColors[this.budgets.length % newColors.length];

    this.data.saveBudget(
      {
        category: value.category,
        limit: Number(value.limit),
        color,
      },
      this.editingId || undefined,
    );

    this.formOpen = false;
  }

  remove(id: string): void {
    this.data.deleteBudget(id);
  }
}
