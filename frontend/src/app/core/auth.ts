import Keycloak from 'keycloak-js';

export const apiUrl = 'http://127.0.0.1:8000';

export const keycloak = new Keycloak({
  url: 'http://localhost:8080',
  realm: 'banking',
  clientId: 'banking-frontend',
});
