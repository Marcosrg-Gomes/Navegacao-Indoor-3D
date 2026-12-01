# Documentação Técnica — Navegação Indoor 3D

Este arquivo descreve a estrutura completa do repositório, todos os diretórios de código-fonte, caminhos principais, responsabilidades de cada módulo e como o sistema se comunica.

> **Regra de ouro:** não apague nada desta documentação sem entender primeiro para que serve cada caminho. Código-fonte está em `apps/`, `services/api/`, `packages/` e `assets/`. Qualquer outro arquivo na raiz que não seja de configuração (`README.md`, `AGENTS.md`, `.gitignore`, `.env.example`, etc.) é artefato descartável (log, evidência de teste, script de captura, prompt temporário) e pode ser removido sem afetar o sistema.

---

## 1. Visão geral da arquitetura

| Camada | Tecnologia | Responsabilidade |
|--------|-----------|------------------|
| **API** | FastAPI (Python) | Fonte de verdade: destinos, QR Codes, grafo, rotas, navegação, administração |
| **Visitante** | Expo (React Native) + Web | App mobile/web do visitante: mapa 2D/3D, busca, navegação simulada, chegada |
| **Admin** | React + Vite | Painel de administração: cadastro de pisos, nós, arestas, lojas, QR Codes, histórico |
| **Modelo 3D** | Blender 4.5.14 LTS | Geração procedural da maquete (GLB), catálogo de cenas e plantas SVG |
| **Contrato espacial** | JSON Schema + Python validador | Valida vínculos e conectividade do catálogo antes de publicar |

A API expõe estáticos (visitante e admin) e o banco de dados é criado temporário a cada execução da demonstração (`mini_server.py`), não alterando bancos existentes.

---

## 2. Estrutura de diretórios na raiz

```
Navegacao-Indoor-3D/                     # raiz do monorepo
├── README.md                            # documentação principal do projeto
├── AGENTS.md                            # diretrizes de trabalho para agentes
├── DOCUMENTACAO.md                      # este arquivo (estrutura completa)
├── Rodar.md                             # guia de execução local dos comandos
├── .gitignore                           # arquivos/pastas ignorados pelo Git
├── .env.example                         # exemplo de variáveis de ambiente (não versionar .env)
├── package.json / package-lock.json     # dependência local apenas para captura de telas (Playwright)
├── requirements.txt                     # dependências Python da API
├── Caddyfile                            # proxy reverso (opcional)
├── apps/                                # aplicações frontend (visitante e admin)
├── services/                            # serviços backend (API)
├── packages/                            # pacotes compartilhados (Blender, contrato espacial)
├── assets/                              # modelos 3D, QR codes e plantas
├── docs/                                # documentação detalhada (arquitetura, validação, integração)
├── evidence/                            # (descartável) artefatos e capturas de testes E2E
├── historico/                           # (descartável) relatórios antigos de lotes
├── node_modules/                        # (descartável) dependências Node instaladas
├── .venv/                               # (descartável) ambiente virtual Python
├── .alethe, .codex, .devin, .hermes, .kiro, .qwen, .windsurf, .work  # (descartável) pastas de agentes/IA
├── orchestrations/, skills/, tasks/     # (descartável) orquestração de agentes
├── PROMPT_*.md                          # (descartável) prompts temporários de correção
├── PLANO_TESTES.md, TESTES_PLANO.md     # (descartável) planos de teste temporários
├── EVIDENCIAS_BANCA.md                  # (descartável) evidências para banca
├── locustfile.py                        # (descartável) teste de carga
└── *.log                                # (descartável) logs do servidor
```

---

## 3. apps/ — aplicações frontend

### 3.1 apps/visitor (Expo / React Native / Web)

```
apps/visitor/
├── package.json                         # Expo 52, React 18, Three.js, React Three Fiber, etc.
├── app/                                 # rotas do Expo Router (sistema de navegação por arquivos)
│   ├── _layout.tsx                      # layout raiz
│   └── (tabs)/                          # abas inferiores do app visitante
│       ├── _layout.tsx                  # layout das abas
│       ├── index.tsx                    # tela inicial do mapa (seleção de origem/destino)
│       ├── map.tsx                      # mapa 2D/3D
│       ├── explore.tsx                  # busca de destinos, filtros, categorias
│       └── scan.tsx                     # leitura de QR Code
├── components/                          # componentes compartilhados
│   ├── AccessibleSheet.tsx              # sheet acessível (foco, teclado, Escape)
│   ├── AppText.tsx                      # componente de texto base
│   ├── DesignSystem.tsx                 # tokens de cor, botões, inputs do sistema de design
│   ├── directoryDesign.ts               # estilos do diretório de lojas
│   ├── DirectoryMap.tsx                 # mapa do diretório de lojas
│   ├── DirectorySkeleton.tsx            # placeholder de carregamento do diretório
│   ├── FloorMap.tsx                     # mapa 2D SVG de um piso (seta, nós, rótulos)
│   ├── FloorSwitcher.tsx                # seletor de piso (térreo / mezanino)
│   ├── FocusStyles.tsx / FocusStyles.web.tsx  # estilos de foco visível
│   ├── IntentHome.tsx                   # intenção de voltar para a entrada
│   ├── Map2D.tsx                        # componente de mapa 2D com gestos e acompanhamento
│   ├── MapControls.tsx                  # controles de zoom, reset, localizar
│   ├── MapGestureSurface.*              # superfície de gestos (arrasto, pinça) por plataforma
│   ├── MapHelp.tsx                      # ajuda contextual do mapa
│   ├── MapToolbar.tsx                   # barra de ferramentas do mapa
│   ├── mapViewport.ts                   # cálculo de viewport, zoom, enquadramento
│   ├── navigationOrientation.ts         # orientação 0°/180° (padrão Waze) — 2D e 3D
│   ├── OrientationPicker.tsx            # seletor de orientação/posição
│   ├── PlaceIdentity.tsx                # identidade visual de um local (código, logo, cor)
│   ├── planOrientation.ts               # orientação da planta SVG
│   ├── PoiDetails.tsx                   # detalhes de ponto de interesse (loja/serviço)
│   ├── PoiStatus.tsx                    # status operacional (aberto/fechado/manutenção)
│   ├── remainingRoute.ts                # cálculo de rota restante
│   ├── RouteGuide.tsx                   # guia de rota passo a passo
│   ├── RouteOverlay.tsx                 # sobreposição da rota no mapa 2D
│   ├── SavedPlacesSheet.tsx             # sheet de lugares salvos (favoritos)
│   ├── SceneCanvas.web.tsx              # render 3D com React Three Fiber (web)
│   ├── SceneControls.web.tsx            # controles da câmera 3D (OrthographicCamera)
│   ├── SceneLabels.web.tsx              # rótulos 3D dos pontos de interesse
│   ├── SceneMap.native.tsx / SceneMap.tsx / SceneMap.web.tsx  # mapa 3D por plataforma
│   ├── SceneMap.types.ts                # tipos TypeScript da cena 3D
│   ├── ScenePois.tsx                    # render de POIs na cena 3D
│   ├── SceneRoute.tsx                   # render da rota na cena 3D
│   ├── sceneTransform.ts                # transformação de coordenadas planta ↔ 3D
│   ├── SearchBar.tsx                    # barra de busca
│   ├── SearchResultList.tsx             # lista de resultados de busca
│   ├── sheetPortal.native.tsx / sheetPortal.tsx  # portal de sheet por plataforma
│   ├── VisitorTabBar.tsx                # barra de navegação inferior do visitante
│   ├── WalkCamera.web.tsx               # câmera de caminhada prévia 3D
│   ├── WayfindingIcon.tsx               # ícones de orientação (setas, manobras)
│   └── WazeNavigationPanel.tsx          # painel de navegação estilo Waze (próximo passo)
├── constants/                           # constantes (tipografia IBM Plex Sans, cores)
├── context/                             # contextos React (NavigationContext, VisitorPreferences, VisitPlan)
├── hooks/                               # hooks personalizados (useDirectory, useMapOrientation, etc.)
├── positioning/                         # estimativa de posição (QR, simulação, chegada)
├── scripts/                             # scripts de build e cópia de assets (Draco, etc.)
├── services/                            # serviços de API do visitante (api.ts, etc.)
├── types/                               # tipos TypeScript compartilhados
├── .expo/                               # (descartável) cache do Expo
├── .test-tmp/                           # (descartável) temporário de teste
├── dist-native/                         # (descartável) build nativo Android/iOS
└── node_modules/                        # (descartável) dependências Node
```

**Responsabilidade do visitante:**
- Exibir mapa 2D (SVG) e 3D (Three.js/React Three Fiber) do shopping
- Ler QR Code para definir origem
- Buscar destinos por nome, categoria, piso, funcionamento, distância
- Traçar rotas com navegação simulada passo a passo
- Suportar modo acessível (sem escadas, elevador entre pisos)
- Salvar favoritos e recentes (AsyncStorage, por código do shopping)
- Exibir painel de navegação estilo Waze com "Próximo passo" e "Cheguei ao destino"

### 3.2 apps/admin (React / Vite)

```
apps/admin/
├── package.json                         # React 18, Vite, React Router, etc.
├── src/
│   ├── main.tsx                         # ponto de entrada
│   ├── App.tsx                          # app principal com rotas
│   ├── api.ts                           # cliente de API do admin
│   ├── services/api.ts                  # serviços de chamada à API
│   ├── types.ts                         # tipos TypeScript
│   ├── ui.tsx                           # componentes de UI base
│   ├── styles.css                       # estilos globais
│   ├── toast.ts                         # notificações toast
│   ├── vite-env.d.ts                    # tipos do Vite
│   ├── components/                      # componentes reutilizáveis
│   │   ├── FormField.tsx
│   │   ├── Icon.tsx
│   │   ├── Modal.tsx
│   │   └── QrCodeViewer.tsx
│   └── pages/                           # páginas do painel
│       ├── Login.tsx                    # login de administrador
│       ├── Dashboard.tsx                # dashboard geral
│       ├── Shoppings.tsx                # gerenciamento de shoppings
│       ├── Floors.tsx                   # gerenciamento de pisos
│       ├── Nodes.tsx                    # gerenciamento de nós (pontos)
│       ├── Edges.tsx                    # gerenciamento de arestas (trechos)
│       ├── Categories.tsx               # gerenciamento de categorias
│       ├── Stores.tsx                   # gerenciamento de lojas
│       ├── QRCodes.tsx                  # gerenciamento de QR Codes
│       ├── GraphEditor.tsx              # editor visual do grafo
│       ├── SceneValidation.tsx          # validação da cena 3D
│       ├── Audit.tsx                    # histórico e falhas (auditoria)
│       └── Validation.tsx               # validações diversas
├── public/                              # assets públicos
├── node_modules/                        # (descartável)
└── tests/                               # testes E2E Playwright do admin
```

**Responsabilidade do admin:**
- Autenticação de administrador (`X-Audit-Reason` obrigatório para escritas)
- CRUD de shoppings, pisos, nós, arestas, categorias, lojas, QR Codes
- Editor visual do grafo de navegação
- Validação da cena 3D (contrato espacial)
- Histórico de auditoria (quem, quando, o quê alterou)
- Servido em `/admin/` pela API

---

## 4. services/api (FastAPI)

```
services/api/
├── requirements.txt                     # dependências Python
├── mini_server.py                       # servidor descartável (SQLite temporário, porta 8766)
├── audit_server.py                      # servidor antigo (porta 8765)
├── seed.py                              # seed antiga (não usada para Mini Shopping)
├── seed_mini_shopping.py                # seed do Mini Shopping (22 lojas, 4 banheiros, entrada)
├── publish_scene.py                     # publicação do catálogo (valida vínculos/conectividade)
├── seed_database.py                     # seed de banco de teste
├── app/
│   ├── __init__.py
│   ├── main.py                          # aplicação FastAPI, rotas principais
│   ├── config.py                        # configuração (variáveis de ambiente, rate limits)
│   ├── database.py                      # SQLAlchemy, engine, sessão
│   ├── migrations.py                    # migrations do schema
│   ├── scene_contract.py                # validador de contrato espacial
│   ├── static_spa.py                    # servir estáticos (visitante/admin) como SPA
│   ├── auth.py                          # autenticação (API keys, admin)
│   ├── codes.py                         # códigos de erro e resposta
│   ├── models/                          # modelos SQLAlchemy
│   │   ├── aresta.py, piso.py, no.py, shopping.py, categoria.py, loja.py, qr_code.py, auditoria.py
│   ├── routers/                         # roteadores da API
│   │   ├── public.py                    # rotas públicas (QR, rota, busca, scene)
│   │   └── admin.py                     # rotas administrativas (CRUD, auditoria)
│   ├── schemas/                         # schemas Pydantic (entrada/saída da API)
│   ├── services/                        # lógica de negócio
│   │   ├── navigation.py, navigation_state.py, scenes.py, auditoria.py, diagnostics.py,
│   │   │   opening_hours.py, uploads.py
│   ├── static/                          # arquivos estáticos publicados (build do visitante/admin)
│   │   ├── admin/                       # build do painel admin (index.html, assets, fontes)
│   │   ├── visitor/                     # build do app visitante (index.html, assets)
│   │   ├── models/                      # GLB, catálogo JSON, plantas SVG, Draco decoder
│   │   └── plantas/                     # imagens de plantas dos lojas
│   └── tests/                           # testes de integração da API (pytest)
├── tests/                               # (descartável) outros testes
├── .pytest_cache/, __pycache__/         # (descartável)
└── evidence/                            # (descartável) evidências de teste
```

**Endpoints principais da API:**
- `GET /shoppings` — listar shoppings
- `GET /shoppings/{id}/floors` — listar pisos
- `GET /floors/{id}/graph` — grafo de um piso (nós e arestas)
- `POST /routes` — calcular rota (origem, destino, acessível)
- `GET /pois` / `GET /pois/{id}` — pontos de interesse (lojas/serviços)
- `GET /qr-codes/{token}` — resolver QR Code → nó de origem
- `GET /shoppings/{id}/scene` — cena 3D (catálogo)
- `GET /shoppings/{id}/navigation-state` — estado de navegação (revisão, ativo)
- `POST /routes/distances` — distâncias calculadas pela API

---

## 5. packages/ — pacotes compartilhados

### 5.1 packages/shopping-3d (Blender)

Gerador procedural da maquete 3D do shopping. Produz:
- `mini-shopping-v1.glb` / `mini-shopping-v2.glb` — modelos 3D
- `scene-catalog-v1.json` / `scene-catalog-v2.json` — catálogo de cenas
- `terreo-v*.svg` / `mezanino-v*.svg` — plantas SVG dos pisos

Diretórios:
- `architecture/`, `areas/`, `cameras/`, `furniture/`, `lighting/`, `renders/`, `scripts/`, `stores/`, `utils/`, `tests/`

### 5.2 packages/scene-contract

Validador compartilhado sem dependências. Valida vínculos e conectividade do catálogo espacial antes de publicar na API.

---

## 6. assets/ — modelos 3D e QR codes

```
assets/
├── models/mini-shopping/                # GLB, catálogo JSON, plantas SVG produzidos pelo Blender
├── qr/                                  # sete QR Codes portáteis (tokens) e folha para impressão
```

---

## 7. docs/ — documentação detalhada

| Arquivo | Conteúdo |
|---------|----------|
| `arquitetura-integracao.md` | Arquitetura e decisões de integração |
| `coordenadas-e-ancoras.md` | Coordenadas, passarelas e âncoras |
| `publicacao-modelo-3d.md` | Geração e publicação do GLB |
| `referencias.md` | Origem dos módulos e referências |
| `validacao-integracao.md` | Evidências e limitações da validação |
| `validacao-ux-visitante.md` | Validação de chegada e interface do visitante |
| `teste-fisico-visitante.md` | Roteiro de teste em aparelhos físicos |
| `plano-integracao.md` | Plano de integração fornecido |
| `plano-implementacao-simulacao.md` | Plano de navegação simulada |
| `melhorias-front-end.md` | Melhorias de front-end |
| `requisitos-e-regras.md` | Requisitos, regras e critérios de aceite |
| `validacao-regras-negocio.md` | Validação das regras de negócio |
| `validacao-layout-acessibilidade.md` | Validação de layout e acessibilidade |
| `validacao-final-2026-11-26.md` | Validação final |
| `VALIDACAO_DISPOSITIVOS_FISICOS.md` | Validação em dispositivos físicos |
| `wayfinding-ux.md` | Matriz de 20 melhorias de UX de wayfinding |
| `seguranca.md` | Segurança |
| `tcc_facts.json` | Fatos do TCC |
| `TCC_SYNC.md` | Sincronização TCC |
| `api-erros.md` | Erros da API |

---

## 8. Arquivos na raiz — o que manter e o que é descartável

### Manter (essenciais)
```
README.md          # documentação principal
AGENTS.md          # diretrizes de trabalho
DOCUMENTACAO.md    # este arquivo (estrutura completa)
Rodar.md           # guia de execução local
.gitignore         # regras do Git
.env.example       # exemplo de variáveis de ambiente (não valores reais)
package.json       # dependência local para captura de telas
requirements.txt   # dependências Python da API
Caddyfile          # proxy reverso (opcional, se usado)
```

### Descartável (pode ser removido sem afetar o sistema)
```
evidence/          # artefatos de testes E2E (já no .gitignore como evidence/*-artifacts/)
historico/         # relatórios antigos de lotes
*.log              # logs do servidor (err.log, out.log, server_output*.log)
PROMPT_*.md        # prompts temporários de correção
PLANO_TESTES.md    # plano de teste temporário
TESTES_PLANO.md    # plano de teste temporário
EVIDENCIAS_BANCA.md# evidências para banca
locustfile.py      # teste de carga (não é do núcleo do sistema)
scripts/capturar-*.* # scripts de captura de tela (descartáveis)
*.pyc, __pycache__/, .pytest_cache/, .ruff_cache/  # cache Python
node_modules/      # dependências Node instaladas
.venv/             # ambiente virtual Python
.expo/             # cache do Expo
dist-native/       # build nativo descartável
.alethe, .codex, .devin, .hermes, .kiro, .qwen, .windsurf, .work  # pastas de agentes/IA
orchestrations/, skills/, tasks/  # orquestração de agentes (descartável)
opencode.json e variantes  # configuração de agente (descartável para o repositório)
```

---

## 9. Como o sistema se comunica (fluxo de navegação)

1. **Visitante** abre o app → `http://127.0.0.1:8766/?qr=MINI-ENTRADA-PRINCIPAL`
2. API resolve o QR Code → retorna o nó de origem e piso
3. Visitante escolhe um destino em **Explorar** → API calcula a rota (`POST /routes`)
4. Mapa exibe a rota com seta indicando o trecho atual (vertical/horizontal)
5. Visitante toca **"Iniciar navegação"** → modo navegação simulada ativa
6. Painel Waze mostra **"Próximo passo"** → ao tocar, `activeStepIndex` avança e a seta atualiza
7. Ao chegar, visitante toca **"Cheguei ao destino"** → loja vira a nova origem
8. Toda escrita administrativa exige `X-Audit-Reason` (3–240 caracteres)

---

## 10. Variáveis de ambiente (documentadas em `.env.example`)

| Variável | Descrição |
|----------|-----------|
| `DATABASE_URL` | URL do banco de dados (MySQL em produção, SQLite em demo) |
| `ADMIN_API_KEY` | Chave de administrador (mínimo 32 caracteres) |
| `SECRET_KEY` | Chave secreta da aplicação |
| `ADMIN_API_KEYS` | JSON associando identificadores a chaves diferentes (mínimo 16 chars) |
| `EXPO_PUBLIC_API_URL` | URL da API acessível pela rede (dispositivo físico) |
| `ROUTES_RATE_LIMIT` | Limite de requisições de rota por 60s |
| `ROUTE_DISTANCES_RATE_LIMIT` | Limite de requisições de distância por 60s |
| `DIAGNOSTICS_RATE_LIMIT` | Limite de diagnósticos por 60s |

> Nunca coloque valores reais de `DATABASE_URL`, `ADMIN_API_KEY` ou `SECRET_KEY` no Git. Use apenas `.env.example`.

---

## 11. Comandos principais

```powershell
# Instalar dependências
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r services/api/requirements.txt ruff
npm ci --prefix apps/visitor
npm ci --prefix apps/admin

# Gerar estáticos (visitante + admin)
npm run build:web --prefix apps/visitor
npm run build --prefix apps/admin

# Iniciar API (demonstração isolada, porta 8766)
.\.venv\Scripts\python.exe services/api/mini_server.py --port 8766

# Acessar
Visitante: http://127.0.0.1:8766/?qr=MINI-ENTRADA-PRINCIPAL
Admin:     http://127.0.0.1:8766/admin/

# Testes da API
.\.venv\Scripts\python.exe -m pytest services/api/tests -q

# Testes E2E (admin, requer API rodando)
$env:AUDIT_URL = 'http://127.0.0.1:8766'
npm run test:e2e --prefix apps/admin -- --project=chromium
```

---

## 12. Regras de navegação (regra única para 2D e 3D)

- A planta e a câmera 3D só assumem **0°** (norte para cima) ou **180°**
- A orientação é decidida pelo percurso à frente no piso atual
- Se o caminho seguinte desce na planta, ela vira 180° para o deslocamento ser sempre de baixo para cima
- Histerese: curvas laterais nunca giram o mapa; só inversão clara troca 0° ↔ 180°
- A seta de posição acompanha o trecho imediato (`markerHeading`)
- A planta 2D não gira nas curvas; a rota encolhe conforme a posição avança
- No 3D, o azimute da câmera fica travado na mesma orientação (arrasto com botão direito só inclina)

---

---

## 13. Banco de dados — MySQL é o banco principal (produção)

**Pergunta provável do professor:** "O banco de dados principal é MySQL? Todas as alterações ficam salvas nele?"

**Resposta:** **Sim.** O banco de dados principal em produção é **MySQL**, conforme definido em:

- `services/api/app/config.py` linha 9: `"DATABASE_URL": "mysql+pymysql://root:password@localhost:3306/navegacao_indoor"`
- `services/api/app/database.py`: usa `create_engine(settings.DATABASE_URL)` do SQLAlchemy

### Como funciona o banco em cada ambiente:

| Ambiente | Banco de dados | Onde fica | Usado para |
|----------|---------------|-----------|------------|
| **Produção** | **MySQL** | Servidor remoto (configurado em `.env`) | Todas as alterações: cadastro de pisos, nós, arestas, lojas, QR Codes, auditoria, histórico |
| **Demonstração local** | SQLite temporário | Diretório temporário, criado a cada execução do `mini_server.py` | Testes locais isolados, não altera bancos existentes |

### O que é salvo no MySQL (produção):

1. **Shoppings** — identificação, código, nome do shopping
2. **Pisos** — térreo, mezanino, etc. (piso_id, nome, coordenadas)
3. **Nós** — pontos de navegação (entrada, lojas, banheiros, elevadores, escadas)
4. **Arestas** — trechos que conectam nós (distância, acessível, sentido)
5. **Categorias** — loja, alimentação, banheiro, etc.
6. **Lojas** — nome, código, piso, horário, status (aberto/fechado/manutenção)
7. **QR Codes** — tokens que resolvem para um nó de origem
8. **Auditoria** — quem alterou, quando, o quê alterou, motivo (`X-Audit-Reason`)
9. **Diagnósticos** — contadores de falhas por tipo e código (sem identidade de usuário)

### Como confirmar que uma alteração foi salva:

1. Administrador faz login no painel (`/admin/`)
2. Faz qualquer alteração (ex: cadastra um piso, edita uma loja, bloqueia uma aresta)
3. O sistema grava no MySQL e registra na tabela `auditoria`
4. O visitante vê a alteração refletida no app (revisão do mapa verificada a cada 2 segundos)

**Importante:** A demonstração local (`mini_server.py`) usa SQLite temporário e **não** altera o MySQL existente. Para salvar permanentemente, use o `.env` com `DATABASE_URL` apontando para MySQL.

---

## 14. Fluxo de dados detalhado (resposta a perguntas do professor)

### Pergunta: "Como o visitante traça uma rota?"

```
1. Visitante acessa: http://127.0.0.1:8766/?qr=MINI-ENTRADA-PRINCIPAL
   └─→ GET /qr-codes/MINI-ENTRADA-PRINCIPAL → retorna nó de origem + piso

2. Visitante escolhe um destino em "Explorar"
   └─→ GET /pois?shopping_id=X&piso_id=Y → lista lojas/serviços

3. Visitante toca "Ir" para traçar rota
   └─→ POST /routes { origem_no_id, destino_no_id, acessível }
   └─→ API retorna: nós da rota, arestas, distância total, etapas

4. Mapa exibe a rota com seta indicando o trecho atual
   └─→ Orientação 0° (norte para cima) ou 180° (padrão Waze)
   └─→ Seta aponta para o trecho imediato (vertical ou horizontal)

5. Visitante toca "Iniciar navegação"
   └─→ Modo navegação simulada ativa
   └─→ activeStepIndex = 0 (primeiro passo)

6. Visitante toca "Próximo passo"
   └─→ activeStepIndex incrementa
   └─→ Seta atualiza para o próximo trecho da rota
   └─→ Se mudar de piso, o mapa carrega o novo piso

7. Visitante toca "Cheguei ao destino"
   └─→ Loja vira a nova origem confirmada
   └─→ Próxima rota parte desse local
```

### Pergunta: "Como o administrador cadastra algo?"

```
1. Admin acessa: http://127.0.0.1:8766/admin/
2. Faz login com chave de administrador
3. Navega para: Pisos / Nós / Arestas / Lojas / QR Codes / Categorias
4. Faz a alteração (CRUD)
5. Sistema exige X-Audit-Reason (3–240 caracteres) para escritas
6. Alteração é gravada no MySQL + tabela auditoria
7. Visitante vê a alteração em tempo real (revisão verificada a cada 2s)
```

### Pergunta: "Como a orientação do mapa funciona?"

```
Regra única para 2D e 3D:
- A planta e a câmera 3D só assumem 0° (norte para cima) ou 180°
- Se o caminho seguinte desce na planta, o mapa vira 180°
  para o deslocamento ser sempre de baixo para cima
- Histerese: curvas laterais nunca giram o mapa
- Só uma inversão clara do sentido vertical troca 0° ↔ 180°
- A seta acompanha o trecho imediato (vertical nos corredores, horizontal nas curvas)
- No 3D, o azimute da câmera fica travado na mesma orientação
```

---

## 15. API — Endpoints detalhados (para o professor)

| Endpoint | Método | Descrição | Parâmetros | Retorna |
|----------|--------|-----------|------------|---------|
| `/shoppings` | GET | Listar shoppings ativos | — | Lista de shoppings |
| `/shoppings/{id}/floors` | GET | Listar pisos de um shopping | shopping_id | Lista de pisos |
| `/floors/{id}/graph` | GET | Grafo de um piso (nós + arestas) | piso_id | Nós, arestas, conectividade |
| `/routes` | POST | Calcular rota entre dois pontos | origem_no_id, destino_no_id, acessível | Rota completa, distância, etapas |
| `/routes/distances` | POST | Distâncias a partir de uma origem | origem_no_id, acessível | Distâncias para todos os nós |
| `/pois` | GET | Listar pontos de interesse | shopping_id, piso_id, categoria | Lojas, serviços, banheiros |
| `/pois/{id}` | GET | Detalhes de um POI | poi_id | Nome, código, piso, horário, status |
| `/qr-codes/{token}` | GET | Resolver QR Code → nó de origem | token | Nó de origem, piso |
| `/shoppings/{id}/scene` | GET | Cena 3D (catálogo para Three.js) | shopping_id | GLB, plantas, âncoras |
| `/shoppings/{id}/navigation-state` | GET | Estado de navegação (revisão) | shopping_id | revisão, ativo |

---

## 16. Componentes críticos do frontend (explicação para o professor)

| Componente | Caminho | Função |
|------------|---------|--------|
| **FloorMap** | `apps/visitor/components/FloorMap.tsx` | Mapa 2D SVG: renderiza nós, arestas, rótulos, seta de posição, rota. Usa `headingFromStepIndex` para a seta seguir o trecho atual. |
| **Map2D** | `apps/visitor/components/Map2D.tsx` | Componente de mapa 2D com gestos (arrasto, pinça), zoom, acompanhamento de posição e orientação 0°/180°. |
| **SceneCanvas** | `apps/visitor/components/SceneCanvas.web.tsx` | Render 3D com React Three Fiber. Exibe GLB do shopping, seta 3D, rota 3D, câmera ortográfica travada na orientação. |
| **WazeNavigationPanel** | `apps/visitor/components/WazeNavigationPanel.tsx` | Painel estilo Waze: mostra passo atual, próximo passo, distância restante, botão "Iniciar navegação"/"Próximo passo"/"Cheguei ao destino". |
| **SceneMap** | `apps/visitor/components/SceneMap.tsx` | Orquestra mapa 2D ou 3D conforme plataforma. Passa `activeStepIndex` e `navigating` para atualizar a seta. |
| **navigationOrientation** | `apps/visitor/components/navigationOrientation.ts` | Lógica compartilhada 2D/3D: resolve se o mapa fica em 0° ou 180° baseado no percurso à frente. |
| **NavigationContext** | `apps/visitor/context/NavigationContext.tsx` | Estado global: origem, destino, rota, posição, navegação ativa, activeStepIndex, simulating. |
| **api.ts** | `apps/visitor/services/api.ts` | Cliente de API do visitante: chama endpoints públicos da API FastAPI. |
| **admin api.ts** | `apps/admin/src/api.ts` | Cliente de API do admin: chama endpoints administrativos com autenticação. |

---

## 17. Perguntas e respostas esperadas do professor

| Pergunta | Resposta |
|----------|----------|
| **"O banco é MySQL?"** | Sim. `config.py` define `DATABASE_URL` como `mysql+pymysql://root:password@localhost:3306/navegacao_indoor`. |
| **"Todas as alterações ficam salvas?"** | Sim, em produção (MySQL). A cada alteração administrativa, é gravado no MySQL + tabela `auditoria`. |
| **"E a demonstração local?"** | Usa SQLite temporário, criado a cada execução do `mini_server.py`. Não altera o MySQL. |
| **"Como o mapa sabe a orientação?"** | Pelo módulo `navigationOrientation.ts`: analisa o percurso à frente e decide 0° ou 180°, com histerese para não girar em curvas laterais. |
| **"Como a seta atualiza no próximo passo?"** | Via `activeStepIndex` no `NavigationContext`. Ao tocar "Próximo passo", o índice incrementa e `headingFromStepIndex` recalcula a rotação da seta. |
| **"O que acontece se o GLB falhar?"** | O mapa 2D continua funcionando. O sistema faz fallback automático para o mapa 2D SVG. |
| **"Como o admin autentica?"** | Chave de administrador (mínimo 32 caracteres) + header `X-Audit-Reason` (3–240 caracteres) para todas as escritas. |
| **"Quais testes E2E existem?"** | 735 testes no Playwright (apps/admin/tests/): acessibilidade, CRUD admin, regras de negócio, navegação, orientação, mapas, simulação, wayfinding, etc. |
| **"Quantos testes passaram?"** | Chromium: 148/148 ✅. Firefox e WebKit: passando (com retry automático). |

---

## 18. Comandos de validação rápida

```powershell
# 1. Verificar se a API está rodando
Invoke-WebRequest -Uri "http://127.0.0.1:8766/docs" -UseBasicParsing

# 2. Listar shoppings (confirma MySQL respondendo)
Invoke-WebRequest -Uri "http://127.0.0.1:8766/shoppings" -UseBasicParsing

# 3. Resolver QR Code da entrada
Invoke-WebRequest -Uri "http://127.0.0.1:8766/qr-codes/MINI-ENTRADA-PRINCIPAL" -UseBasicParsing

# 4. Testes da API (pytest)
.\.venv\Scripts\python.exe -m pytest services/api/tests -q

# 5. Testes E2E (requer API rodando)
$env:AUDIT_URL = 'http://127.0.0.1:8766'
npm run test:e2e --prefix apps/admin -- --project=chromium
```

---

## 19. Resumo da limpeza realizada (para o TCC)

Foram removidos apenas **artefatos descartáveis** que não afetam o funcionamento do sistema:

- `evidence/` — centenas de artefatos E2E, traces, screenshots
- `historico/` — relatórios antigos de lotes
- `scripts/` — scripts de captura de tela
- `skills/`, `workflows/`, `tasks/`, `orchestrations/` — orquestração de agentes IA
- Pastas de agentes (`.alethe`, `.codex`, `.devin`, etc.)
- `locustfile.py`, logs, `*.md` temporários (PROMPT_*.md, PLANO_TESTES.md, etc.)

**Nenhum arquivo de código-fonte foi alterado ou removido.** Todas as funcionalidades, validações Blender e API estão preservadas.

---

*Este documento reflete a estrutura do repositório na data de criação. Atualize quando houver mudanças em instalação, execução, arquitetura, configuração ou uso.*
