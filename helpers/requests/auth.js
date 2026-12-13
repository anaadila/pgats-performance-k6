import http from 'k6/http';

const baseUrl = __ENV.BASE_URL || 'http://localhost:3000';

export function realizarLogin(email, password) {
  const payload = JSON.stringify({ email, password });
  return http.post(`${baseUrl}/auth/login`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });
}

export function cadastrarUsuario(name, email, password) {
  const payload = JSON.stringify({ name, email, password });
  return http.post(`${baseUrl}/auth/register`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });
}

export function consultarUsuarioLogado(token) {
  return http.get(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}