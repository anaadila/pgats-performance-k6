import http from 'k6/http';

const baseUrl = __ENV.BASE_URL || 'http://localhost:3000';

export function criarProduto(produto, token) {
  return http.post(`${baseUrl}/products`, JSON.stringify(produto), {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
}

export function listarProdutos() {
  return http.get(`${baseUrl}/products`);
}