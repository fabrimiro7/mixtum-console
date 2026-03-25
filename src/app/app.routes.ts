import { Routes } from '@angular/router';

import { AppComponent } from './app.component';
import { LoginComponent } from './modules/auth/components/login/login.component';
import { SignupComponent } from './modules/auth/components/signup/signup.component';
import { SignupSuccessComponent } from './modules/auth/components/signup-success/signup-success.component';
import { VerifyEmailComponent } from './modules/auth/components/verify-email/verify-email.component';
import { DashboardComponent } from './modules/dashboard/components/dashboard/dashboard.component';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [

  {
    path: 'login', 
    component: LoginComponent
  },
  {
    path: 'signup',
    component: SignupComponent
  },
  {
    path: 'signup/success',
    component: SignupSuccessComponent
  },
  {
    path: 'account/verify-email/:key',
    component: VerifyEmailComponent
  },
  {
    path: '', 
    component: MainLayoutComponent, 
    canActivate: [authGuard],
    children: [
      {
        path: '', 
        redirectTo: 'dashboard', 
        pathMatch: 'full'
      },
      {
        path: 'dashboard', 
        component: DashboardComponent
      },
    ]
  },

  { path: '**', redirectTo: '/' } 

];