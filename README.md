# Testes de Performance com Grafana k6 — E-commerce Performance Lab API

Projeto de automação de testes de performance e carga desenvolvido com **Grafana k6** para o trabalho de conclusão da disciplina de Automação de Testes de Performance (PGATS), executando testes contra a API [E-commerce Performance Lab API](https://github.com/tiagotaq/ecommerce_performance_lab_api).

---

## Estrutura do Projeto

```text
.
├── fixtures/
│   └── produtos.json          # Massa de dados externa utilizada via SharedArray (DDT)
├── helpers/
│   └── requests/
│       ├── auth.js            # Requisições modularizadas de autenticação e cadastro de usuários
│       ├── orders.js          # Requisição modularizada de listagem de pedidos
│       └── products.js        # Requisições modularizadas de criação e listagem de produtos
├── tests/
│   └── ecommerce.test.js      # Script principal com cenários de modelo fechado e aberto
└── README.md
```

---

## Pré-requisitos e Como Executar

### 1. Instalar o Grafana k6
Siga a [documentação oficial do k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) e confirme a instalação com:

```bash
k6 version
```

### 2. Clonar e subir a API alvo localmente
Em um diretório separado deste repositório, execute:

```bash
git clone https://github.com/tiagotaq/ecommerce_performance_lab_api.git
cd ecommerce_performance_lab_api
npm install
npm start
```

Por padrão, a API será iniciada em `http://localhost:3000`.

### 3. Executar a suíte de testes

**Execução padrão (passando a variável de ambiente `BASE_URL`):**
```bash
k6 run -e BASE_URL=http://localhost:3000 tests/ecommerce.test.js
```

**Execução com exportação do relatório HTML (Web Dashboard):**

* **Git Bash / Linux / macOS:**
  ```bash
  K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_PERIOD=2s K6_WEB_DASHBOARD_EXPORT=relatorio.html k6 run -e BASE_URL=http://localhost:3000 tests/ecommerce.test.js
  ```

* **PowerShell (Windows):**
  ```powershell
  $env:K6_WEB_DASHBOARD="true"; $env:K6_WEB_DASHBOARD_PERIOD="2s"; $env:K6_WEB_DASHBOARD_EXPORT="relatorio.html"; k6 run -e BASE_URL=http://localhost:3000 tests/ecommerce.test.js
  ```

---

## Conceitos Aplicados no Código

A tabela abaixo detalha onde e como cada conceito exigido foi implementado no projeto:

| # | Conceito | Onde foi aplicado | Como funciona no código |
| :-: | :--- | :--- | :--- |
| 1 | **Ramp-up e Ramp-down (`stages`)** | `tests/ecommerce.test.js` (`options.scenarios.cenario_modelo_fechado.stages`) | Define 3 estágios de carga ao longo de 45s: subida gradual (*ramp-up*) de 0 até 30 VUs, manutenção do platô (*steady state*) em 30 VUs e redução gradual (*ramp-down*) até 0 VUs. |
| 2 | **Think Time (`sleep`)** | `tests/ecommerce.test.js` (`fluxoModeloFechado`) | Insere pausas com `sleep(1)` entre as requisições do cenário fechado para simular o tempo de espera de um usuário real. O cenário aberto não utiliza `sleep` para não comprometer a taxa fixa de requisições por segundo. |
| 3 | **Checks** | `tests/ecommerce.test.js` (`setup`, `fluxoModeloFechado` e `fluxoModeloAberto`) | Valida com `check()` os status HTTP esperados em cada endpoint: `200` em `POST /auth/login`, `GET /auth/me`, `GET /products` e `GET /orders`, e `201` em `POST /auth/register` e `POST /products`. |
| 4 | **Thresholds** | `tests/ecommerce.test.js` (`options.thresholds`) | Estabelece critérios de aprovação/reprovação (`avg<400` para duração média e `rate<0.01` para taxa de falhas) nas métricas nativas (`http_req_duration`, `http_req_failed`) e nas métricas customizadas por endpoint (`post_register_duration`, `post_products_duration`, `post_products_failed`, `get_products_duration`, `get_products_failed`, `get_orders_duration` e `get_orders_failed`). |
| 5 | **Geração dinâmica de dados únicos** | `tests/ecommerce.test.js` (`fluxoModeloFechado`) | Importa `exec` de `k6/execution` e combina `exec.vu.idInTest`, `exec.vu.iterationInInstance` e `Date.now()` para gerar nomes e e-mails únicos em `POST /auth/register` (evitando erro `409 E-mail em uso`) e nomes únicos em `POST /products`. |
| 6 | **Reaproveitamento de dados entre requests** | `tests/ecommerce.test.js` (`setup` -> `fluxoModeloFechado` e `fluxoModeloAberto`) | Extrai o token JWT retornado por `POST /auth/login` via `resLogin.json('token')` e o reutiliza no cabeçalho `Authorization: Bearer <token>` em `POST /products`, `GET /auth/me` e `GET /orders`. |
| 7 | **Variáveis de ambiente** | `helpers/requests/auth.js`, `helpers/requests/products.js` e `helpers/requests/orders.js` | Lê `__ENV.BASE_URL` com fallback padrão (`const baseUrl = __ENV.BASE_URL \|\| 'http://localhost:3000';`), permitindo sobrescrever a URL alvo via flag `-e BASE_URL=...` na linha de comando. |
| 8 | **Data-Driven Testing (`SharedArray`)** | `tests/ecommerce.test.js` e `fixtures/produtos.json` | Carrega a massa de produtos de um arquivo JSON externo via `new SharedArray('produtos', () => JSON.parse(open('../fixtures/produtos.json')))`, compartilhando os dados em memória entre as VUs para alimentar os cadastros em `POST /products`. |
| 9 | **Função `setup`** | `tests/ecommerce.test.js` (`export function setup()`) | Executa uma única vez antes dos cenários de carga para autenticar o usuário padrão (`admin@ecommerce.local`) via `POST /auth/login` e retornar `{ token }` para o parâmetro `data` das funções de teste. |
| 10 | **Métricas customizadas** | `tests/ecommerce.test.js` (`k6/metrics`) | Cria métricas `Trend` (`post_register_duration`, `post_products_duration`, `get_products_duration`, `get_orders_duration`) e `Rate` (`post_products_failed`, `get_products_failed`, `get_orders_failed`) para acompanhar latência e taxa de erros de forma isolada por endpoint. |
| 11 | **Carga com Modelo Fechado** | `tests/ecommerce.test.js` (`options.scenarios.cenario_modelo_fechado`) | Configura o executor `ramping-vus` apontando para `fluxoModeloFechado`, controlando a carga pela quantidade de usuários virtuais simultâneos (até 30 VUs durante 45s) com `sleep(1)`. |
| 12 | **Carga com Modelo Aberto** | `tests/ecommerce.test.js` (`options.scenarios.cenario_modelo_aberto`) | Configura o executor `constant-arrival-rate` apontando para `fluxoModeloAberto`, mantendo taxa fixa de 25 iterações por segundo durante 35s (`preAllocatedVUs: 25`, `maxVUs: 35`). |
| 13 | **Modularização de testes** | `helpers/requests/auth.js`, `helpers/requests/products.js` e `helpers/requests/orders.js` | Extrai as requisições HTTP para funções reutilizáveis (`realizarLogin`, `cadastrarUsuario`, `consultarUsuarioLogado`, `criarProduto`, `listarProdutos`, `listarPedidos`), importadas em `tests/ecommerce.test.js`. |

---

## Endpoints Cobertos

* `POST /auth/login` — Autenticação inicial executada na função `setup()`
* `POST /auth/register` — Cadastro dinâmico de novos usuários (modelo fechado)
* `POST /products` — Cadastro de produtos com massa externa via `SharedArray` (modelo fechado)
* `GET /products` — Listagem de produtos (modelo fechado)
* `GET /auth/me` — Consulta do usuário autenticado (modelo aberto)
* `GET /orders` — Listagem de pedidos autenticada (modelo aberto)