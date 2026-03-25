import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './signup.component.html',
  styleUrls: ['./signup.component.scss'],
})
export class SignupComponent implements OnInit {
  signupForm!: FormGroup;
  signupError: string | null = null;
  isLoading = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.signupForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required]],
    }, { validators: this.passwordsMatchValidator });
  }

  get emailControl(): AbstractControl | null {
    return this.signupForm.get('email');
  }

  get passwordControl(): AbstractControl | null {
    return this.signupForm.get('password');
  }

  get confirmPasswordControl(): AbstractControl | null {
    return this.signupForm.get('confirmPassword');
  }

  private passwordsMatchValidator(group: AbstractControl): ValidationErrors | null {
    const password = group.get('password')?.value;
    const confirm = group.get('confirmPassword')?.value;
    if (!password || !confirm) {
      return null;
    }
    return password === confirm ? null : { passwordsMismatch: true };
  }

  get passwordValue(): string {
    return this.passwordControl?.value || '';
  }

  get hasMinLength(): boolean {
    return this.passwordValue.length >= 8;
  }

  get hasUppercase(): boolean {
    return /[A-Z]/.test(this.passwordValue);
  }

  get hasLowercase(): boolean {
    return /[a-z]/.test(this.passwordValue);
  }

  get hasNumber(): boolean {
    return /[0-9]/.test(this.passwordValue);
  }

  get hasSymbol(): boolean {
    return /[^A-Za-z0-9]/.test(this.passwordValue);
  }

  onSubmit(): void {
    this.signupError = null;
    if (this.signupForm.invalid) {
      this.signupForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    const credentials = {
      email: this.signupForm.value.email,
      password: this.signupForm.value.password,
    };

    this.authService.signup(credentials).subscribe({
      next: (result) => {
        this.isLoading = false;
        if (result === 'pending_verification') {
          this.router.navigate(['/signup/success'], {
            state: { email: this.signupForm.value.email },
          });
        } else if (result === 'authenticated') {
          // In casi particolari in cui la signup autentica subito
          // si può ridirezionare direttamente alla dashboard
          // (il login flow già gestisce il redirect di default).
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.signupError = null;

        if (err?.fieldErrors || err?.nonFieldErrors) {
          const fieldErrors = err.fieldErrors as Record<string, string[]>;
          const nonFieldErrors = err.nonFieldErrors as string[];

          Object.entries(fieldErrors || {}).forEach(([field, messages]) => {
            const control = this.signupForm.get(field);
            if (control && messages.length) {
              const existingErrors = control.errors || {};
              control.setErrors({
                ...existingErrors,
                backend: messages[0],
              });
            }
          });

          if (nonFieldErrors && nonFieldErrors.length) {
            this.signupError = nonFieldErrors[0];
          }
        } else {
          let message = 'Si è verificato un errore durante la registrazione. Riprova più tardi.';
          if (err?.error?.detail) {
            message = err.error.detail;
          } else if (err?.error?.errors && Array.isArray(err.error.errors)) {
            const first = err.error.errors[0];
            if (first?.message) {
              message = first.message;
            }
          }
          this.signupError = message;
        }
      },
    });
  }
}

