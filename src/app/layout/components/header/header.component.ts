import { Component, Output, EventEmitter } from '@angular/core';
import { NgIf } from '@angular/common'; 

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [NgIf], 
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss']
})
export class HeaderComponent {

  @Output() mobileMenuToggled = new EventEmitter<void>();

  isProfileMenuOpen = false; 

  toggleMobileMenu(): void {
    console.log('Header: Toggle mobile menu button clicked');
    this.mobileMenuToggled.emit();
  }

  toggleProfileMenu(): void {
    this.isProfileMenuOpen = !this.isProfileMenuOpen;
  }

}