# Guia técnico completo — Navegação Indoor 3D

Este é o ponto de entrada técnico do monorepo: explica funcionalidades, caminhos,
arquitetura, API, execução, validação e publicação. O [README](README.md) contém
o roteiro funcional; os documentos especializados em `docs/` aprofundam cada tema.

## 1. Objetivo e funcionalidades

O sistema orienta visitantes de um mini shopping por plantas 2D e maquete 3D. A
API é a fonte de verdade para identidades, disponibilidade, QR Codes, grafo e
rotas. O Blender é a fonte das posições físicas e da geometria publicada.

O visitante pode:

- definir a origem por QR Code ou escolha manual;
- buscar lojas e serviços por nome, categoria, piso e disponibilidade;
- receber rota com distância, instruções e transições entre pisos;
- selecionar rota sem escadas, excluindo escadas e escadas rolantes;
- simular o deslocamento, pausar, recalcular e confirmar a chegada;
- usar 2D em todas as plataformas e 3D somente na web;
- guardar favoritos, recentes e preferência de ajuda no dispositivo, sem salvar
  posição ou credenciais.

O administrador pode manter shoppings, pisos, nós, arestas, categorias, lojas e
QR Codes; validar grafo e catálogo espacial; e consultar auditoria e diagnósticos.

## 2. Arquitetura e contrato de dados

```text
Blender + catálogo versionado
        │ GLB, plantas SVG, âncoras, códigos e coordenadas
        ▼
assets/models/mini-shopping ──► publish_scene.py ──► static/models (gerado)
                                                        │
Visitante (Expo) ───────── /api público ───────────────┼──► FastAPI + SQLAlchemy
Admin (React/Vite) ─────── /api/admin autenticado ─────┘       │
                                                                ▼
                                                       SQLite temporário ou MySQL
```

1. O frontend não é dono de coordenadas físicas nem IDs numéricos.
2. O catálogo associa modelo, códigos estáveis, âncoras e pisos.
3. A API calcula a rota no grafo atual; o cliente somente a apresenta.
4. O publicador valida catálogo, GLB, códigos, coordenadas e conectividade antes
   de disponibilizar uma cena.
5. Uma falha ou divergência 3D mantém o mapa 2D e as instruções disponíveis.

Contrato detalhado: [docs/arquitetura-integracao.md](docs/arquitetura-integracao.md).

## 3. Mapa do repositório

```text
apps/
  visitor/                 Aplicativo Expo/React Native (web, Android e iOS)
  admin/                   Painel React/Vite e testes E2E Playwright
assets/
  models/mini-shopping/    GLB, catálogo e plantas canônicos versionados
  qr/                      QR Codes portáteis e folha de impressão
docs/                      Arquitetura, regras, validações e material acadêmico
packages/
  scene-contract/          Schema e validações do contrato espacial
  shopping-3d/             Gerador e validações Blender
services/api/
  app/                     FastAPI, modelos, schemas, roteadores e serviços
  tests/                   Testes de integração e unidade da API
  mini_server.py           Demonstração isolada com SQLite temporário
  publish_scene.py         Publicação validada de cena candidata
README.md                  Visão funcional e operação principal
Rodar.md                   Comandos locais por cenário
AGENTS.md                  Regras de contribuição e proteção do projeto
```

### Visitante — `apps/visitor`

| Caminho | Responsabilidade |
|---|---|
| `app/` | Rotas Expo Router: mapa, explorar, QR e layouts. |
| `components/Map2D.tsx`, `FloorMap.tsx` | Planta SVG, rota, marcador, zoom, pan e acompanhamento. |
| `components/Scene*.web.tsx` | Cena Three.js, rota, POIs e rótulos no navegador. |
| `components/navigationOrientation.ts` | Orientação compartilhada 0°/180° para 2D e 3D. |
| `components/RouteGuide.tsx`, `WazeNavigationPanel.tsx` | Instruções e estados da navegação simulada. |
| `context/NavigationContext.tsx` | Origem, destino, rota, revisão e simulação. |
| `context/VisitorPreferences.tsx` | Favoritos, recentes e ajuda local. |
| `hooks/` e `positioning/` | Consulta, acessibilidade, orientação e estimativa de posição. |
| `services/api.ts` | Cliente público da API. |

### Administração — `apps/admin`

| Caminho | Responsabilidade |
|---|---|
| `src/App.tsx` | Rotas e estrutura principal do painel. |
| `src/api.ts`, `src/services/api.ts` | Cliente autenticado da API administrativa. |
| `src/pages/` | Dashboard, lojas, categorias, pisos, nós, arestas, QR, grafo, cena, validação e auditoria. |
| `src/components/` | Campos, modal, ícones e visualizador de QR. |
| `tests/` | Cenários Playwright de API, navegação, acessibilidade e regras de negócio. |

### API — `services/api`

| Caminho | Responsabilidade |
|---|---|
| `app/main.py` | Monta `/api`, `/api/admin`, `/static`, `/admin` e o visitante. |
| `app/routers/public.py` | Endpoints públicos de shopping, grafo, POI, QR, rota e cena. |
| `app/routers/admin.py` | Sessão, auditoria, validações e CRUD administrativo. |
| `app/services/navigation.py` | Motor de rotas, inclusive modo acessível. |
| `app/services/scenes.py` | Leitura e inspeção da cena publicada. |
| `app/models/` e `app/schemas/` | Entidades SQLAlchemy e contratos Pydantic. |
| `app/auth.py` | Validação de chave administrativa. |
| `app/static_spa.py` | Fallback SPA para builds publicados. |

### Cena e contrato

- `packages/shopping-3d/`: modelagem, exportação, validação geométrica e render Blender.
- `packages/scene-contract/`: contrato espacial compartilhado e independente do app.
- `assets/models/mini-shopping/`: fonte canônica dos artefatos versionados.
- `assets/qr/`: tokens QR independentes de domínio, apropriados para impressão.
- `services/api/app/static/`: saída gerada; nunca editar manualmente.

## 4. API

Todos os endpoints são montados por `app/main.py`. A página OpenAPI da instância
em execução é a fonte atualizada de schemas e exemplos.

### Público — prefixo `/api`

| Método | Caminho | Finalidade |
|---|---|---|
| `POST` | `/diagnostics/events` | Registra diagnóstico permitido pelo visitante. |
| `GET` | `/shoppings`, `/shoppings/{id}` | Consulta shoppings ativos. |
| `GET` | `/shoppings/{id}/floors` | Lista pisos. |
| `GET` | `/shoppings/{id}/navigation-state` | Obtém revisão e disponibilidade da navegação. |
| `GET` | `/shoppings/{id}/scene` | Obtém catálogo de cena validado. |
| `GET` | `/floors/{id}/graph` | Obtém nós e arestas desenháveis. |
| `POST` | `/routes` | Calcula rota e instruções. |
| `GET` | `/routes/distances` | Calcula distâncias desde uma origem. |
| `GET` | `/pois`, `/pois/{id}` | Lista ou detalha locais públicos. |
| `GET` | `/qr-codes/{token}` | Resolve QR em uma origem. |

### Administração — prefixo `/api/admin`

| Grupo | Caminhos principais |
|---|---|
| Sessão e auditoria | `/session`, `/audit`, `/audit/{id}/restore`, `/diagnostics` |
| Validação | `/graph/validate`, `/shoppings/{id}/scene/validation` |
| CRUD | `/shoppings`, `/floors`, `/nodes`, `/edges`, `/stores`, `/categories`, `/qr-codes` |
| Planta | `POST /floors/{id}/upload-planta` |

Escritas administrativas exigem autenticação e justificativa de auditoria. Nunca
registre chaves, tokens ou conteúdo de `.env` em documentação ou no Git.

## 5. Execução local

Pré-requisitos: Python 3.11+, Node.js 22+, npm e Blender 4.5.14 LTS apenas para
regenerar a cena.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r services/api/requirements.txt ruff
npm ci --prefix apps/visitor
npm ci --prefix apps/admin
npm run build:web --prefix apps/visitor
npm run build --prefix apps/admin
.\.venv\Scripts\python.exe services/api/mini_server.py --port 8766
```

- Visitante: `http://127.0.0.1:8766/?qr=MINI-ENTRADA-PRINCIPAL`
- Administração: `http://127.0.0.1:8766/admin/`
- OpenAPI: `http://127.0.0.1:8766/docs`

`mini_server.py` usa SQLite temporário. Para desenvolvimento persistente, siga
[Rodar.md](Rodar.md) e `services/api/.env.example`.

## 6. Builds e validação

```powershell
# Visitante
npm run typecheck --prefix apps/visitor
npm run test --prefix apps/visitor
npm run build:web --prefix apps/visitor
npm run build:native --prefix apps/visitor

# Admin
npm run build --prefix apps/admin

# API: integração isolada
.\.venv\Scripts\python.exe -m pytest services/api/tests/test_integracao_funcional.py services/api/tests/test_integracao_admin_visitante.py services/api/tests/test_seguranca_estabilidade.py -q

# E2E: com mini server ativo
$env:AUDIT_URL = 'http://127.0.0.1:8766'
npm run test:e2e --prefix apps/admin -- --project=chromium
```

Os builds de web vão para `services/api/app/static/visitor` e `services/api/app/static/admin`.
Eles são gerados e ignorados: sempre use os comandos oficiais, nunca edite-os.

## 7. Publicação 3D

1. Modifique o gerador em `packages/shopping-3d/`.
2. Valide a geometria e gere uma cena candidata em staging.
3. Inspecione modelo, catálogo e plantas.
4. Copie os artefatos aprovados para `assets/models/mini-shopping/` com release novo.
5. Execute `services/api/publish_scene.py` para validar e publicar.
6. Rode builds, testes e inspeção visual.

Os comandos e critérios completos estão em [docs/publicacao-modelo-3d.md](docs/publicacao-modelo-3d.md).

## 8. Segurança e manutenção

- Não versione `.env`, bancos locais, chaves, certificados, logs ou evidências transitórias.
- Não altere manualmente GLB, catálogo publicado ou builds estáticos.
- Não publique cena, faça migração, commit, push ou operação destrutiva sem pedido explícito.
- Comente código somente para explicar decisões, restrições ou efeitos colaterais não óbvios.
- Ao mudar comandos, contratos, caminhos ou arquitetura, atualize este guia e o documento específico afetado.

## 9. Documentos complementares

| Assunto | Documento |
|---|---|
| Contratos e integração | [docs/arquitetura-integracao.md](docs/arquitetura-integracao.md) |
| Regras de negócio | [docs/requisitos-e-regras.md](docs/requisitos-e-regras.md) |
| UX e orientação | [docs/wayfinding-ux.md](docs/wayfinding-ux.md) |
| Publicação 3D | [docs/publicacao-modelo-3d.md](docs/publicacao-modelo-3d.md) |
| Segurança | [docs/seguranca.md](docs/seguranca.md) |
| Validação de integração | [docs/validacao-integracao.md](docs/validacao-integracao.md) |
| Acessibilidade | [docs/accessibility/](docs/accessibility/) |
| Dispositivos físicos | [docs/VALIDACAO_DISPOSITIVOS_FISICOS.md](docs/VALIDACAO_DISPOSITIVOS_FISICOS.md) |
| Execução da parte prática | [docs/COMO_EXECUTAR_PARTE_PRATICA.md](docs/COMO_EXECUTAR_PARTE_PRATICA.md) |

Última revisão: 30 de novembro de 2026.
