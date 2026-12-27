import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { PendingCartAction, Profile, ShippingAddress } from '../models/db.models';
import { Supabase } from './supabase';
import { ToastService } from './toast.service';

@Injectable({ providedIn: 'root' })
export class Auth {
  private supabase = inject(Supabase).client;
  private router = inject(Router);
  private toast = inject(ToastService);

  readonly profile = signal<Profile | null>(null);
  readonly authModalOpen = signal(false);
  readonly redirectAfterAuth = signal<string | null>(null);
  readonly pendingCartAction = signal<PendingCartAction | null>(null);
  readonly loading = signal(false);

  readonly isLoggedIn = computed(() => this.profile() !== null);
  readonly isAdmin = computed(() => this.profile()?.role === 'admin');

  private onPendingActionCallback: ((action: PendingCartAction) => void) | null = null;
  private onAuthChangeListeners: Array<(profile: Profile | null) => void> = [];
  private initPromise: Promise<void>;

  constructor() {
    this.initPromise = this.initializeSession();

    this.supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session?.user) {
        this.profile.set(null);
        this.notifyListeners(null);
        return;
      }

      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        // Defer DB fetch out of Supabase's auth lock callback
        setTimeout(() => {
          this.loadProfile(session.user.id);
        }, 0);
      }
    });
  }

  waitForInit(): Promise<void> {
    return this.initPromise;
  }

  onProfileChange(cb: (profile: Profile | null) => void): void {
    this.onAuthChangeListeners.push(cb);
  }

  registerPendingActionHandler(cb: (action: PendingCartAction) => void): void {
    this.onPendingActionCallback = cb;
  }

  openAuthModal(redirectUrl?: string, pendingAction?: PendingCartAction): void {
    if (redirectUrl) this.redirectAfterAuth.set(redirectUrl);
    if (pendingAction) this.pendingCartAction.set(pendingAction);
    this.authModalOpen.set(true);
  }

  closeAuthModal(): void {
    this.authModalOpen.set(false);
    this.pendingCartAction.set(null);
    this.redirectAfterAuth.set(null);
  }

  // --- Email + Password (Active for Sprint 4 DB/RLS testing & fallback) ---
  async signInWithPassword(email: string, password: string): Promise<boolean> {
    this.loading.set(true);
    try {
      const { data, error } = await this.supabase.auth.signInWithPassword({ email, password });
      if (error) {
        this.toast.show(error.message, 'error');
        return false;
      }
      if (data.user) {
        const loaded = await this.loadProfile(data.user.id);
        this.completePostAuth(loaded);
      }
      return true;
    } finally {
      this.loading.set(false);
    }
  }

  // --- Email OTP (Wired for Sprint 5) ---
  async sendEmailOtp(email: string): Promise<boolean> {
    this.loading.set(true);
    try {
      const { error } = await this.supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true }
      });
      if (error) {
        this.toast.show(error.message, 'error');
        return false;
      }
      this.toast.show(`6-digit OTP sent to ${email}.`, 'success');
      return true;
    } finally {
      this.loading.set(false);
    }
  }

  async verifyEmailOtp(email: string, token: string): Promise<boolean> {
    this.loading.set(true);
    try {
      const { data, error } = await this.supabase.auth.verifyOtp({
        email,
        token,
        type: 'email'
      });
      if (error) {
        this.toast.show(error.message, 'error');
        return false;
      }
      if (data.user) {
        const loaded = await this.loadProfile(data.user.id);
        this.completePostAuth(loaded);
      }
      return true;
    } finally {
      this.loading.set(false);
    }
  }

  // --- Google OAuth (Wired for Sprint 5) ---
  async signInWithGoogle(): Promise<void> {
    const redirectTo = window.location.origin + (this.redirectAfterAuth() || window.location.pathname);
    const { error } = await this.supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo }
    });
    if (error) {
      this.toast.show(error.message, 'error');
    }
  }

  async updateContactDetails(
    fullName: string,
    phone: string,
    address: ShippingAddress
  ): Promise<boolean> {
    const current = this.profile();
    if (!current) return false;

    const { error } = await this.supabase
      .from('profiles')
      .update({
        full_name: fullName,
        phone,
        shipping_address: address
      })
      .eq('id', current.id);

    if (error) {
      this.toast.show(`Could not save profile: ${error.message}`, 'error');
      return false;
    }

    this.profile.set({
      ...current,
      full_name: fullName,
      phone,
      shipping_address: address
    });
    return true;
  }

  async signOut(): Promise<void> {
    await this.supabase.auth.signOut();
    this.profile.set(null);
    this.notifyListeners(null);
    this.toast.show('You have been signed out.');
    this.router.navigate(['/']);
  }

  private async initializeSession(): Promise<void> {
    const { data } = await this.supabase.auth.getSession();
    if (data.session?.user) {
      await this.loadProfile(data.session.user.id);
    }
  }

  private async loadProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await this.supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error || !data) {
      this.profile.set(null);
      this.notifyListeners(null);
      return null;
    }

    const loaded = data as Profile;
    this.profile.set(loaded);
    this.notifyListeners(loaded);
    return loaded;
  }

  private completePostAuth(loaded: Profile | null): void {
    this.authModalOpen.set(false);
    if (loaded) {
      this.toast.show(`Signed in as ${loaded.full_name || loaded.email}`, 'success');
    }

    const pending = this.pendingCartAction();
    const redirect = this.redirectAfterAuth();
    this.pendingCartAction.set(null);
    this.redirectAfterAuth.set(null);

    if (pending && this.onPendingActionCallback) {
      this.onPendingActionCallback(pending);
      return;
    }

    if (redirect) {
      this.router.navigateByUrl(redirect);
    } else if (loaded?.role === 'admin') {
      this.router.navigate(['/admin/orders']);
    }
  }

  private notifyListeners(profile: Profile | null): void {
    this.onAuthChangeListeners.forEach((cb) => cb(profile));
  }
}
