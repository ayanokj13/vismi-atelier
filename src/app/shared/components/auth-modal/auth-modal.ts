import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Auth } from '../../../core/services/auth';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-auth-modal',
  imports: [FormsModule],
  templateUrl: './auth-modal.html',
  styleUrl: './auth-modal.scss'
})
export class AuthModal {
  readonly auth = inject(Auth);
  private toast = inject(ToastService);

  readonly mode = signal<'otp' | 'password'>('password');
  readonly step = signal<'email' | 'otp'>('email');
  readonly email = signal('');
  readonly password = signal('');
  readonly otpCode = signal('');
  readonly cooldown = signal(0);

  private timer: ReturnType<typeof setInterval> | null = null;

  async sendOtp(): Promise<void> {
    const trimmed = this.email().trim();
    if (!trimmed || !trimmed.includes('@')) {
      this.toast.show('Please enter a valid email address.', 'error');
      return;
    }
    const ok = await this.auth.sendEmailOtp(trimmed);
    if (ok) {
      this.step.set('otp');
      this.startCooldown();
    }
  }

  async verifyOtp(): Promise<void> {
    if (this.otpCode().trim().length !== 6) {
      this.toast.show('Enter the 6-digit verification code.', 'error');
      return;
    }
    const ok = await this.auth.verifyEmailOtp(this.email().trim(), this.otpCode().trim());
    if (ok) this.resetFields();
  }

  async signInWithPassword(): Promise<void> {
    const trimmed = this.email().trim();
    if (!trimmed || !this.password()) {
      this.toast.show('Enter both email and password.', 'error');
      return;
    }
    const ok = await this.auth.signInWithPassword(trimmed, this.password());
    if (ok) this.resetFields();
  }

  async continueWithGoogle(): Promise<void> {
    await this.auth.signInWithGoogle();
  }

  fillTestAccount(role: 'customer' | 'admin'): void {
    this.mode.set('password');
    if (role === 'admin') {
      this.email.set('admin@vismi.test');
      this.password.set('Admin123!');
    } else {
      this.email.set('customer@vismi.test');
      this.password.set('Customer123!');
    }
  }

  close(): void {
    this.resetFields();
    this.auth.closeAuthModal();
  }

  private resetFields(): void {
    this.step.set('email');
    this.otpCode.set('');
    this.password.set('');
  }

  private startCooldown(): void {
    this.cooldown.set(60);
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => {
      const next = this.cooldown() - 1;
      this.cooldown.set(next);
      if (next <= 0 && this.timer) clearInterval(this.timer);
    }, 1000);
  }
}
