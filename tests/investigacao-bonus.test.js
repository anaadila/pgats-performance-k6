import http from 'k6/http';
import { Trend, Rate } from 'k6/metrics';
import { realizarLogin } from '../helpers/requests/auth.js';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

const rotas = [
  { nome: 'status', path: '/status', auth: false },
  { nome: 'auth_me', path: '/auth/me', auth: true },
  { nome: 'products_list', path: '/products', auth: false },
  { nome: 'product_by_id', path: '/products/1', auth: false },
  { nome: 'product_stock', path: '/products/1/stock', auth: false },
  { nome: 'categories', path: '/categories', auth: false },
  { nome: 'orders', path: '/orders', auth: true },
];

const metricas = {};
for (const r of rotas) {
  metricas[r.nome] = {
    duracao: new Trend(`duracao_${r.nome}`),
    erro: new Rate(`erro_${r.nome}`),
  };
}

export const options = { vus: 10, duration: '20s' };

export function setup() {
  const res = realizarLogin('admin@ecommerce.local', '123456');
  return { token: res.json('token') };
}

export default function (data) {
  for (const r of rotas) {
    const params = r.auth ? { headers: { Authorization: `Bearer ${data.token}` } } : {};
    const res = http.get(`${BASE_URL}${r.path}`, params);
    metricas[r.nome].duracao.add(res.timings.duration);
    metricas[r.nome].erro.add(res.status < 200 || res.status >= 400);
  }
}