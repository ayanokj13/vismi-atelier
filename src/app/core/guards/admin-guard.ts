import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from '../services/auth';
import { ToastService } from '../services/toast.service';

export const adminGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);
  const toast = inject(ToastService);

  await auth.waitForInit();

  if (auth.isAdmin()) return true;

  if (!auth.isLoggedIn()) {
    auth.openAuthModal(state.url);
    return false;
  }

  toast.show('Admin access required.', 'error');
  return router.createUrlTree(['/']);
};
