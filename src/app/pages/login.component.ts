import { NgIf } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../data.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, NgIf, RouterLink],
  templateUrl: './login.component.html'
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  error = '';
  registering = false;
  isSubmitting = false;

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.minLength(2), Validators.maxLength(60)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]]
  });

  toggleMode(): void {
    this.registering = !this.registering;
    this.error = '';
    const nameValidators = this.registering
      ? [Validators.required, Validators.minLength(2), Validators.maxLength(60)]
      : [Validators.minLength(2), Validators.maxLength(60)];

    this.form.controls.name.setValidators(nameValidators);
    if (!this.registering) {
      this.form.controls.name.setValue('');
    }
    this.form.controls.name.updateValueAndValidity();
  }

  submit(): void {
    if (this.form.invalid || this.isSubmitting) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    this.error = '';
    const value = this.form.getRawValue();
    const request = this.registering
      ? this.auth.register(value.name, value.email, value.password)
      : this.auth.login(value.email, value.password);

    request.subscribe({
      next: () => {
        this.isSubmitting = false;
        void this.router.navigateByUrl('/dashboard');
      },
      error: (err: { error?: { error?: string } }) => {
        this.isSubmitting = false;
        this.error = err.error?.error || (
          this.registering
            ? 'Could not create the account. Is the API server running?'
            : 'Email or password is incorrect.'
        );
      }
    });
  }
}
