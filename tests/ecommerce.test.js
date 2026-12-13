import { sleep, check } from 'k6';
import { SharedArray } from 'k6/data'
import { Trend, Rate } from 'k6/metrics';
import exec from 'k6/execution';
import { realizarLogin, cadastrarUsuario, consultarUsuarioLogado } from '../helpers/requests/auth.js';
import { criarProduto, listarProdutos } from '../helpers/requests/products.js';
import { listarPedidos } from '../helpers/requests/orders.js';

const produtosMassa = new SharedArray('produtos', function () {
  return JSON.parse(open('../fixtures/produtos.json'));
});

const registerDuration = new Trend('post_register_duration');

const createProductDuration = new Trend('post_products_duration');
const createProductFailRate = new Rate('post_products_failed');

const listProductsDuration = new Trend('get_products_duration');
const listProductsFailRate = new Rate('get_products_failed');

const listOrdersDuration = new Trend('get_orders_duration');
const listOrdersFailRate = new Rate('get_orders_failed');

export const options = {
  scenarios: {
    cenario_modelo_fechado: {
      executor: 'ramping-vus',
      exec: 'fluxoModeloFechado',
      stages: [
        { duration: '10s', target: 30 },
        { duration: '25s', target: 30 },
        { duration: '10s', target: 0 },
      ],
    },
    cenario_modelo_aberto: {
      executor: 'constant-arrival-rate',
      exec: 'fluxoModeloAberto',
      rate: 25,
      timeUnit: '1s',
      duration: '35s',
      preAllocatedVUs: 25,
      maxVUs: 35,
    },
  },
  thresholds: {
    http_req_duration: ['avg<400'],
    http_req_failed: ['rate<0.01'],

    post_register_duration: ['avg<400'],
    post_products_duration: ['avg<400'],
    post_products_failed: ['rate<0.01'],
    get_products_duration: ['avg<400'],
    get_products_failed: ['rate<0.01'],
    get_orders_duration: ['avg<400'],
    get_orders_failed: ['rate<0.01']
  },
};

export function setup() {
  const resLogin = realizarLogin('admin@ecommerce.local', '123456');

  check(resLogin, {
    'Setup - POST /auth/login status 200': (r) => r.status === 200,
  });

  return { token: resLogin.json('token') };
}

export function fluxoModeloFechado(data) {

  // Cadastro de usuário
  const idUnico = `${exec.vu.idInTest}_${exec.vu.iterationInInstance}_${Date.now()}`;
  const resRegister = cadastrarUsuario(
    `Usuario ${idUnico}`,
    `user_${idUnico}@ecommerce.local`,
    '123456'
  );
  registerDuration.add(resRegister.timings.duration);
  check(resRegister, {
    'POST /auth/register status 201': (r) => r.status === 201,
  });

  sleep(1);

  // Cadastro de produto
  const produtoBase = produtosMassa[Math.floor(Math.random() * produtosMassa.length)];
  const resProduto = criarProduto(
    {
      name: `${produtoBase.name} ${idUnico}`,
      description: produtoBase.description,
      categoryId: produtoBase.categoryId,
      price: produtoBase.price,
      stock: produtoBase.stock,
    },
    data.token
  );
  createProductDuration.add(resProduto.timings.duration);
  createProductFailRate.add(resProduto.status < 200 || resProduto.status >= 400);
  check(resProduto, {
    'POST /products status 201': (r) => r.status === 201,
  });

  sleep(1);

  // Listagem de produtos
  const resListaProdutos = listarProdutos();
  listProductsDuration.add(resListaProdutos.timings.duration);
  listProductsFailRate.add(resListaProdutos.status < 200 || resListaProdutos.status >= 400);
  check(resListaProdutos, {
    'GET /products status 200': (r) => r.status === 200,
  });

  sleep(1);
}

export function fluxoModeloAberto(data) {
  // Informações do usuário logado
  const resMe = consultarUsuarioLogado(data.token);
  check(resMe, {
    'GET /auth/me status 200': (r) => r.status === 200,
  });

  // Listagem de pedidos
  const resOrders = listarPedidos(data.token);
  listOrdersDuration.add(resOrders.timings.duration);
  listOrdersFailRate.add(resOrders.status < 200 || resOrders.status >= 400);
  check(resOrders, {
    'GET /orders status 200': (r) => r.status === 200,
  });
}