import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app';
import { keycloak } from './app/core/auth';

keycloak.init({ onLoad: 'login-required', pkceMethod: 'S256', checkLoginIframe: false })
  .then((authenticated) => {
    if (!authenticated) {
      throw new Error('Keycloak authentication was not completed');
    }
    return bootstrapApplication(AppComponent, appConfig);
  })
  .catch((err: unknown) => {
    console.error('Authentication or application startup failed', err);
    const root = document.querySelector('app-root');
    if (root) {
      root.textContent = 'Unable to start the application. Check the Keycloak service and try again.';
    }
  });
