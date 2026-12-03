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
| Execução final com MySQL | [docs/EXECUCAO_FINAL_MYSQL.md](docs/EXECUCAO_FINAL_MYSQL.md) |


## 10. Referência de implementação

### Fluxo, responsabilidades e limites

**Problema atendido.** GPS não é confiável dentro de prédios. O sistema
orienta o visitante de um mini shopping entre uma origem confirmada e um destino,
usando grafo de circulação, planta 2D e, na web, maquete 3D.

**Arquitetura.** apps/visitor/ é o app Expo do visitante;
apps/admin/ é o painel React/Vite; services/api/app/ é a API FastAPI e fonte
de verdade; packages/shopping-3d/ gera a cena no Blender; e
packages/scene-contract/ valida o contrato que conecta esses módulos. O mapa
de diretórios da seção 3 indica o papel de cada pasta.

**Processamento de rota.** O cálculo ocorre no servidor, em
services/api/app/services/navigation.py. O visitante envia POST /api/routes por
apps/visitor/services/api.ts; o endpoint em app/routers/public.py valida a
chamada e o motor monta o grafo de No e Aresta. A resposta tipada por
app/schemas/rota.py contém nós, etapas, distância, instruções, resumo e revisão.
O cliente só apresenta esse resultado.

**Acessibilidade.** A opção “rota sem escadas” solicita
acessivel: true. O motor descarta arestas não acessíveis e trechos de escada ou
escada rolante; a conexão entre pisos precisa usar um caminho permitido, como
elevador. Logo, a rota pode ser mais longa ou inexistir. Não é correto afirmar
que ela substitui uma avaliação física de acessibilidade do local.

**Definição da origem.** Um QR contém token estável, não coordenadas
confiadas diretamente. GET /api/qr-codes/{token} resolve QRCode para um No;
seleção manual e confirmação de chegada também atualizam a origem. O movimento
do marcador é uma simulação — não mede a posição física da pessoa.

**Coerência entre 2D e 3D.** O catálogo em
assets/models/mini-shopping/scene-catalog-v*.json relaciona GLB, plantas,
pisos, códigos e âncoras. O Blender exporta e valida a cena, o contrato espacial
verifica a estrutura e services/api/publish_scene.py só publica artefatos
aprovados. Quando 3D ou cena falham, o aplicativo mantém o fallback 2D.

### Dados e interfaces HTTP

| Assunto | Caminho ou endpoint | Resposta curta |
|---|---|---|
| Entidades | services/api/app/models/ | Shopping → Piso → No; Aresta liga nós; Loja, Categoria, QRCode e Auditoria completam o domínio. |
| Busca | GET /api/pois | Filtra e lista destinos do visitante. |
| Piso/grafo | GET /api/shoppings/{id}/floors; GET /api/floors/{id}/graph | Disponibiliza andares e elementos desenháveis. |
| Rota | POST /api/routes; GET /api/routes/distances | Calcula caminho e distâncias no servidor. |
| Cena | GET /api/shoppings/{id}/scene | Entrega o catálogo de cena validado. |
| Administração | /api/admin/* | CRUD, upload de planta, validações, diagnósticos e auditoria; escritas exigem autenticação e motivo. |

### Verificação integrada

1. A tela visitante resolve a origem e consulta POIs pelo cliente HTTP.
2. A API devolve rota, instrucoes e revisao; a interface 2D ou 3D a apresenta.
3. A simulacao exercita o comportamento da interface sem alegar rastreamento.
4. O painel verifica grafo, catalogo e auditoria antes da operacao.
5. A visualizacao 3D usa ativos versionados e preserva o fallback 2D.

Para campos, códigos HTTP e exemplos atualizados, a fonte executável é /docs
(OpenAPI) enquanto a API está em execução. Os roteiros complementares estão em
docs/APRESENTACAO_TCC_*.md; resultados e evidências devem ser confirmados nos
documentos de validação, sem alegar métricas que não estejam registradas.

### Mapa detalhado dos módulos

No visitante, app contem apenas telas e layouts do Expo Router: _layout inicia
provedores; index conduz o inicio da jornada; map reune planta e detalhe do
local; explore faz busca e filtros; scan trata camera, QR e entrada manual.
context contem estado compartilhado: NavigationContext administra shopping,
piso, origem, destino, rota, revisao, chegada e simulacao; VisitorPreferences
persiste favoritos, recentes e ajuda; VisitPlan organiza multiplas paradas.

components concentra apresentacao. Map2D, FloorMap, MapToolbar, MapControls e
mapViewport definem planta, zoom, deslocamento e enquadramento. As variantes
MapGestureSurface.web e MapGestureSurface.native isolam eventos de mouse/toque
das particularidades web e nativa. RouteGuide, RouteOverlay e
WazeNavigationPanel mostram instrucoes e progresso. SearchBar, SearchResultList,
PoiDetails e PoiStatus formam a consulta de destinos. SceneCanvas.web,
SceneMap.web, SceneRoute, ScenePois, SceneLabels.web e SceneControls.web formam
a visualizacao Three.js; SceneMap.native preserva alternativa sem WebGL.
navigationOrientation, planOrientation e sceneTransform concentram convencoes de
orientacao e coordenadas; os demais arquivos visuais fornecem tipografia, foco,
icones, folhas modais e elementos reutilizaveis.

No painel, pages possui uma tela por operacao: Dashboard consolida estado; Login
inicia sessao; Shoppings, Floors, Nodes, Edges, Stores, Categories e QRCodes
executam CRUD; GraphEditor e Validation verificam topologia; SceneValidation
verifica publicacao 3D; Audit apresenta historico. App reune as rotas e main
inicializa React. services/api e api concentram HTTP; types define contratos; ui,
toast e components sao blocos de interface reutilizaveis.

Na API, main compoe a aplicacao. config le configuracao; database fornece
engine, Base e sessoes; migrations aplica atualizacoes compativeis. models
representa tabelas e relacionamentos; schemas define entrada e saida HTTP;
routers separa acesso publico do administrativo. services/navigation implementa
o motor de caminhos; navigation_state produz revisao; scenes relaciona catalogo
e banco; opening_hours interpreta disponibilidade; auditoria, diagnostics e
uploads tratam rastreabilidade, telemetria agregada e plantas enviadas.

No pacote shopping-3d, architecture construi a estrutura do edificio; stores
monta lojas; furniture, areas e lighting acrescentam mobiliario, areas comuns e
iluminacao; cameras cria vistas; navigation produz ancoras; utils reune
geometria e operacoes de malha. main orquestra a geracao, config concentra
parametros, scene_setup cria a cena e scripts exporta, valida, renderiza ou
testa o Blender. scene-contract mantem schema e validador independente. assets
guarda somente entradas e saidas versionadas, sem edicao manual dos artefatos.

### Contratos administrativos

O CRUD administrativo segue um padrao: GET sem identificador lista, POST cria,
GET com identificador consulta, PUT atualiza e DELETE remove. O padrao existe
para shoppings, floors, nodes, edges, stores, categories e qr-codes. O upload
de planta usa POST em floors/{id}/upload-planta. session confirma acesso; audit
e audit/{id}/restore tratam rastreabilidade; diagnostics consulta falhas
agregadas; graph/validate verifica topologia; e
shoppings/{id}/scene/validation verifica compatibilidade espacial. Toda escrita
requer chave administrativa e justificativa de auditoria.

## 11. Ciclo completo dos dados

Esta seção descreve o caminho de uma informação desde sua origem até a tela ou
o banco. Ela é útil para entender onde cada decisão é tomada e evitar que o
cliente seja tratado como fonte de verdade.

```text
Cadastro administrativo ──POST/PUT/DELETE──> FastAPI ──SQLAlchemy──> MySQL/SQLite
                                                      │
Catálogo e modelo Blender ──publish_scene.py──> ativos estáticos + metadados da cena
                                                      │
Visitante ──GET/POST /api──> FastAPI ──consulta/cálculo──> resposta JSON
   │                                                                   │
   └── exibe planta 2D ou cena 3D <──── rota, POIs, QR, grafo e revisão ┘
```

1. O **Blender** cria geometria, plantas e o catálogo espacial. Esses arquivos
   não são alterados pelo visitante nem pelo painel em tempo de execução.
2. O **painel administrativo** cria ou atualiza dados de domínio: shopping,
   pisos, nós, arestas, destinos, categorias e QR Codes. A API valida a chamada,
   registra auditoria e persiste a alteração na mesma transação.
3. O **visitante** somente lê dados públicos e solicita cálculos. Ele envia IDs
   de nós para a rota; não envia uma linha pronta, coordenadas arbitrárias ou
   uma decisão de caminho.
4. A **API** consulta as tabelas atuais, filtra registros inativos e calcula o
   trajeto com o grafo vigente. Por isso um bloqueio de aresta passa a afetar a
   próxima consulta sem atualizar o aplicativo.
5. Favoritos, recentes e preferência de ajuda são mantidos localmente no
   aparelho pelo aplicativo visitante. A posição do visitante não é gravada no
   banco entre sessões; a simulação também não é rastreamento físico.

## 12. Banco de dados e persistência

### 12.1 Onde os dados são salvos

Em execução persistente, `DATABASE_URL` aponta para MySQL e o SQLAlchemy grava
as entidades nas tabelas abaixo. Em demonstração e testes, a mesma camada pode
usar SQLite temporário. `app/database.py` cria o *engine*, abre uma sessão por
requisição com `get_db()` e garante o fechamento ao final. Na inicialização,
`app/main.py` executa `Base.metadata.create_all()` e `upgrade_schema()` para
instalações novas e ajustes aditivos compatíveis.

| Tabela | Guarda | Vínculos e regra importante |
|---|---|---|
| `shoppings` | identificação, nome, endereço, coordenadas opcionais e publicação | raiz do domínio; `ativo=false` o retira das rotas públicas. |
| `pisos` | andar, nível vertical, planta e medidas físicas | pertence a `shoppings`; suas medidas convertem coordenadas normalizadas em distância. |
| `nos` | pontos navegáveis, coordenadas, tipo e rótulo | pertence a `pisos`; `coord_x` e `coord_y` ficam entre 0 e 1. |
| `arestas` | trechos do grafo, distância, direção, acessibilidade e bloqueio | liga dois nós; uma aresta inativa não é usada pelo motor. |
| `categorias` | classificação e ícone dos destinos | referenciada por `lojas`. |
| `lojas` | POIs, contato, horário, status e visibilidade | possui um `no_id` único: cada destino chega a um único nó do grafo. |
| `qr_codes` | token impresso, nó correspondente e ativação | possui `no_id` único; o token identifica um ponto, não contém coordenadas. |
| `auditoria` | autor, motivo, entidade, ação e estados antes/depois | trilha de alterações administrativas; omite tokens de QR e credenciais. |
| `diagnosticos` | contador por tipo e código de falha | telemetria agregada, sem IP, token, percurso ou identidade do visitante. |

### 12.2 Relações que sustentam a navegação

```text
Shopping 1 ── N Piso 1 ── N No
                         ├── 0..1 Loja ── 1 Categoria
                         └── 0..1 QRCode

No 1 ── N Aresta (origem)       Aresta N ── 1 No (destino)
```

Uma rota não é salva como entidade permanente: ela é calculada sob demanda a
partir de `nos` e `arestas`. Já os dados de catálogo 3D ficam em artefatos
versionados publicados, associados por códigos estáveis de shopping, piso, nó e
POI. Isso separa dados de navegação (banco) de geometria (Blender/ativos).

### 12.3 Escrita, consistência e histórico

- As operações administrativas usam `POST`, `PUT` e `DELETE` sob
  `/api/admin`. Todas exigem `X-API-Key` e `X-Audit-Reason` entre 3 e 240
  caracteres.
- A API valida os schemas Pydantic antes da escrita: IDs devem ser positivos,
  coordenadas são normalizadas, tipos de nó são enumerados e extremos de uma
  aresta não podem ser iguais.
- Chaves únicas, chaves estrangeiras e *checks* complementam as validações. Uma
  violação de integridade é traduzida para `409 Conflict`.
- O serviço de auditoria grava o snapshot e a mutação na mesma transação. A
  restauração reutiliza as validações atuais; não reintroduz tokens de QR e
  recusa conflitos posteriores.

## 13. Referência da API HTTP

Base local típica: `http://127.0.0.1:8000`. A documentação interativa gerada
pelo FastAPI fica em `/docs`; o contrato que segue explica o propósito e o uso
real no sistema. Todas as respostas usam JSON, salvo `204 No Content`.

### 13.1 Convenções e erros

| Item | Regra |
|---|---|
| API pública | Prefixo `/api`; não requer chave administrativa. |
| API administrativa | Prefixo `/api/admin`; requer `X-API-Key`. |
| Escritas administrativas | Também requerem `X-Audit-Reason`, codificado pelo cliente quando necessário. |
| Validação | `422` para corpo ou parâmetro inválido; a resposta contém `detail`. |
| Recurso inexistente/inativo | `404`. |
| Conflito de regra ou banco | `409`; por exemplo, destino indisponível ou vínculo/código duplicado. |
| Limite de taxa | `429` e, para rotas limitadas, `Retry-After`. Os limites são por IP direto e por processo. |
| Falha de rota | `X-Error-Code` diferencia casos como `SEM_ROTA` e `DESTINO_INDISPONIVEL`. |
| Saúde | `GET /health` retorna `status` e versão, sem depender das telas SPA. |

O cliente visitante usa timeout de 10 segundos e repete somente `GET` em falhas
transitórias. O cliente administrativo usa timeout de 15 segundos, guarda a
chave apenas em `sessionStorage` e envia a justificativa antes de mutações.

### 13.2 Chamadas públicas do visitante

| Chamada | Quem chama / quando | Dados recebidos ou enviados | Fonte principal |
|---|---|---|---|
| `GET /api/shoppings` | início da jornada | shoppings ativos | `shoppings` |
| `GET /api/shoppings/{id}` | seleção/atualização do shopping | um shopping ativo | `shoppings` |
| `GET /api/shoppings/{id}/floors` | carga do mapa | pisos ativos ordenados por `nivel` | `pisos` |
| `GET /api/floors/{id}/graph` | desenho de uma planta | nós, arestas internas e conexões verticais | `nos`, `arestas` |
| `GET /api/pois?q=&categoria_id=&shopping_id=&piso_id=` | busca e filtros | destinos ativos; `q` consulta nome e categoria | `lojas` com `nos`, `pisos`, `categorias` |
| `GET /api/pois/{id}` | detalhe de um destino | dados atuais, horário e disponibilidade | `lojas` e `categorias` |
| `GET /api/qr-codes/{token}` | leitura de QR | QR resolvido e o nó que passa a ser a origem | `qr_codes` e `nos` |
| `POST /api/routes` | botão **Ir**, recálculo e rota acessível | envia origem/destino; recebe nós, etapas, distância, instruções, resumo e revisão | grafo em `nos`/`arestas` |
| `GET /api/routes/distances?origem_no_id=&acessivel=` | ordenação por distância | mapa `{no_id: metros}` para nós alcançáveis | grafo em `nos`/`arestas` |
| `GET /api/shoppings/{id}/navigation-state` | polling enquanto o app está ativo | `revisao` e estado de publicação | estado atual de navegação/cena |
| `GET /api/shoppings/{id}/scene` | abertura da visualização 3D web | versão, release, GLB, pisos, POIs e âncoras | catálogo publicado + vínculos do banco |
| `POST /api/diagnostics/events` | falha técnica classificada | envia somente `tipo` e `codigo`; retorna `204` | contador `diagnosticos` |

Exemplo de solicitação de rota:

```http
POST /api/routes
Content-Type: application/json

{
  "origem_no_id": 10,
  "destino_no_id": 42,
  "acessivel": true,
  "confirmar_indisponivel": false
}
```

`acessivel=true` faz o motor excluir arestas não acessíveis, escadas e escadas
rolantes. `confirmar_indisponivel=true` só é enviado depois de o visitante ser
informado de que o destino está fechado ou em manutenção. A resposta de sucesso
inclui `nos` para desenhar a linha, `etapas` para orientar, `resumo` para
indicadores e `revisao` para detectar desatualização.

### 13.3 Chamadas administrativas

| Grupo | Operações | Finalidade |
|---|---|---|
| Sessão | `GET /api/admin/session` | verifica a chave e retorna a identidade usada na auditoria. |
| Shoppings | `GET/POST /shoppings`, `GET/PUT/DELETE /shoppings/{id}` | mantém a entidade raiz e sua publicação. |
| Pisos | `GET/POST /floors`, `GET/PUT/DELETE /floors/{id}` | mantém andar, planta e medidas; `GET /floors?shopping_id=` filtra. |
| Planta | `POST /floors/{id}/upload-planta` | recebe arquivo multipart no campo `file` e devolve o piso com a URL da planta. |
| Nós | `GET/POST /nodes`, `GET/PUT/DELETE /nodes/{id}` | mantém coordenadas e tipos do grafo; `GET /nodes?piso_id=` filtra. |
| Arestas | `GET/POST /edges`, `GET/PUT/DELETE /edges/{id}` | mantém trechos, direção, distância, acessibilidade e bloqueio; `GET /edges?piso_id=` filtra. |
| Destinos | `GET/POST /stores`, `GET/PUT/DELETE /stores/{id}` | mantém POIs e disponibilidade. |
| Categorias | `GET/POST /categories`, `GET/PUT/DELETE /categories/{id}` | mantém classificação e ícone. |
| QR Codes | `GET/POST /qr-codes`, `GET/PUT/DELETE /qr-codes/{id}` | vincula token impresso a um nó. |
| Grafo | `GET /graph/validate?piso_id=` | verifica topologia e condições de navegação. |
| Cena | `GET /shoppings/{id}/scene/validation` | verifica coerência entre a cena publicada e os registros. |
| Auditoria | `GET /audit?entidade=&before_id=&limit=` e `POST /audit/{id}/restore` | consulta e restaura alterações válidas. |
| Diagnósticos | `GET /diagnostics` | consulta contadores agregados de falhas. |

Os corpos de criação correspondem aos arquivos em `services/api/app/schemas/`:
`shopping.py`, `piso.py`, `no.py`, `aresta.py`, `loja.py`, `categoria.py` e
`qr_code.py`. O `PUT` aceita alteração parcial, mas rejeita `null` nos campos
obrigatórios. A interface `/docs` mostra a forma atualizada de cada corpo e
resposta a partir dos próprios schemas executáveis.

## 14. Fluxos funcionais de ponta a ponta

### Ler QR e iniciar uma rota

1. A câmera ou a entrada manual fornece um token.
2. `getQRCode(token)` em `apps/visitor/services/api.ts` chama
   `GET /api/qr-codes/{token}`.
3. A API verifica se QR, nó, piso e shopping estão ativos e devolve o nó.
4. `NavigationContext` mantém esse nó como origem apenas na sessão corrente.
5. Ao escolher um POI, `calculateRoute()` envia os IDs de origem e destino.
6. `NavigationEngine` monta o grafo atual, encontra o menor caminho permitido e
   retorna a rota. A interface desenha o resultado sem gravar uma posição real.

### Cadastrar ou bloquear um corredor

1. O administrador altera uma aresta pela tela correspondente.
2. `apps/admin/src/services/api.ts` solicita motivo, inclui os cabeçalhos de
   autenticação/auditoria e chama a rota administrativa.
3. `app/routers/admin.py` valida nós, piso, distância e regras de conexão.
4. SQLAlchemy persiste a alteração em `arestas`; o serviço de auditoria registra
   quem alterou, por quê e o estado anterior/posterior.
5. A próxima consulta de rota não utilizará uma aresta `ativa=false`. O polling
   de revisão informa ao visitante que uma rota já exibida precisa ser recalculada.

### Publicar uma cena 3D

1. O pacote `shopping-3d` gera e valida uma cena candidata.
2. O catálogo descreve modelo, pisos, POIs e âncoras por códigos estáveis.
3. `publish_scene.py` verifica estrutura, arquivos, relações espaciais e
   conectividade antes de publicar ativos estáticos.
4. A API expõe somente o catálogo aprovado por `GET /api/shoppings/{id}/scene`.
5. A web carrega o GLB e alinha rota/POIs com as âncoras; se falhar, o mapa 2D
   continua disponível.

## 15. Roteiro de exploração técnica

Para estudar o sistema de forma progressiva, siga esta ordem:

1. `README.md` para o comportamento do produto e execução demonstrativa.
2. `DOCUMENTACAO.md` (este guia) para dados, arquivos e integrações.
3. `services/api/app/main.py` para ver como rotas, banco, estáticos e SPAs são
   conectados.
4. `services/api/app/routers/public.py` e `routers/admin.py` para as entradas
   HTTP; depois `schemas/` para formatos e `models/` para persistência.
5. `services/api/app/services/navigation.py` para o cálculo de caminho e
   `navigation_state.py` para a revisão que sincroniza os clientes.
6. `apps/visitor/services/api.ts` e `apps/admin/src/services/api.ts` para ver
   exatamente como cada frontend chama a API e trata timeout, autenticação e erro.
7. `packages/scene-contract/` e `packages/shopping-3d/` para entender por que
   as coordenadas e os artefatos 3D permanecem consistentes.

Última revisão: 2 de dezembro de 2026.
