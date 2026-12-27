import { inject } from '@angular/core';
import { CanActivateFn } from '@angular/router';
import { Auth } from '../services/auth';

export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(Auth);
  await auth.waitForInit();

  if (auth.isLoggedIn()) return true;
  auth.openAuthModal(state.url);
  return false;
};
