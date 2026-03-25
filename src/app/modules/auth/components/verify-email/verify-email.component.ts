import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './verify-email.component.html',
  styleUrls: ['./verify-email.component.scss'],
})
export class VerifyEmailComponent implements OnInit {
  isLoading = true;
  success = false;
  errorMessage: string | null = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private authService: AuthService,
  ) {}

  ngOnInit(): void {
    const key = this.route.snapshot.paramMap.get('key');
    if (!key) {
      this.isLoading = false;
      this.errorMessage = 'Chiave di verifica mancante o non valida.';
      return;
    }

    this.authService.confirmEmail(key).subscribe({
      next: () => {
        this.isLoading = false;
        this.success = true;
      },
      error: (err) => {
        this.isLoading = false;
        if (err?.code === 'invalid_key') {
          this.errorMessage = 'Questo link di verifica non è valido.';
        } else if (err?.code === 'invalid_or_expired') {
          this.errorMessage = 'Questo link di verifica è scaduto o è già stato utilizzato.';
        } else {
          this.errorMessage = 'Si è verificato un errore durante la verifica della tua email. Riprova più tardi.';
        }
      },
    });
  }
}

