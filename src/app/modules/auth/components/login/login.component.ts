import { Component, OnInit } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent implements OnInit {
  loginForm!: FormGroup;
  loginError: string | null = null;
  isLoading = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router
  ) { }

  ngOnInit(): void {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', Validators.required],
      rememberMe: [false]
    });
  }

  onSubmit(): void {
    this.loginError = null;
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;

    const credentials = {
      email: this.loginForm.value.email,
      password: this.loginForm.value.password
    };

    this.authService.login(credentials)
      .subscribe({
        next: (success) => {
          this.isLoading = false;
          if (!success) {
            // Caso in cui il servizio ritorna 'false' (es. credenziali non valide gestite lato service)
            this.loginError = 'Le credenziali inserite non sono valide. Verifica email e password.';
          }
        },
        error: (err) => {
          this.isLoading = false;
          
          let errorMessage = 'Si è verificato un errore durante la comunicazione con il server. Riprova più tardi.';

          if (err && err.status === 401) {
             errorMessage = 'Accesso non autorizzato. Controlla le tue credenziali.';
          } else if (err && err.error && err.error.message) {
            // Tenta di estrarre un messaggio più specifico dall'oggetto errore API
            errorMessage = err.error.message;
          } else if (err && err.message) {
            // Tenta di usare un messaggio più specifico se disponibile
            errorMessage = err.message;
          }

          this.loginError = errorMessage;
        }
      });
  }

  loginWithGoogle(): void { /* ... */ }
  loginWithGitHub(): void { /* ... */ }
}
