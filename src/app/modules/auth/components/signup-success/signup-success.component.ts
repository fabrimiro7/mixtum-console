import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-signup-success',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './signup-success.component.html',
  styleUrls: ['./signup-success.component.scss'],
})
export class SignupSuccessComponent {
  email: string | null;

  constructor() {
    // Prefer history.state per supportare anche refresh della pagina
    this.email = (history.state && history.state['email']) || null;
  }
}

