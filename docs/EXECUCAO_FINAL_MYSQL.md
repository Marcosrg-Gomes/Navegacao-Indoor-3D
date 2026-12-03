# Execucao final em outro PC com MySQL

Este procedimento inicia a versao integrada para apresentacao: FastAPI, banco
MySQL persistente, aplicativo visitante e painel administrativo compilados e
servidos pelo mesmo processo. Nao use mini_server.py neste roteiro: ele existe
para demonstracao isolada e pode selecionar SQLite quando a URL nao estiver
exportada antes da inicializacao.

O procedimento foi escrito para PowerShell no Windows. Ele nao instala Blender:
os artefatos finais (GLB, catalogo e plantas) ja devem acompanhar o repositorio.
Nao copie .env de outro computador e nao coloque senhas ou chaves neste arquivo.

## 1. Itens que devem acompanhar o projeto

Copie o repositorio completo, incluindo:

- apps/visitor e apps/admin, com package-lock.json;
- services/api, incluindo requirements.txt;
- packages/scene-contract e packages/shopping-3d;
- assets/models/mini-shopping, com mini-shopping-v2.glb,
  scene-catalog-v2.json, terreo-v2.svg e mezanino-v2.svg;
- assets/qr, para leitura ou demonstracao dos tokens impressos.

Nao sao necessarios node_modules, .venv, services/api/app/static/admin,
services/api/app/static/visitor, bancos .db, .env ou arquivos de evidencia.
Os dois diretorios static sao gerados pelos comandos abaixo.

## 2. Pre-requisitos no computador da apresentacao

- Windows com PowerShell;
- Python 3.11 ou superior, disponivel como python;
- Node.js 22 ou superior, com npm;
- MySQL Server 8 instalado, iniciado e acessivel localmente;
- permissao para criar um banco e um usuario MySQL;
- acesso a rede somente na primeira instalacao de dependencias. Se a sala nao
  tiver internet, leve os caches/instaladores ou execute npm ci antes.

Confira as ferramentas antes de continuar:

~~~powershell
python --version
node --version
npm --version
Get-Service -Name '*mysql*'
~~~

O ultimo comando deve listar o servico MySQL com Status Running. Caso mysql nao
esteja no PATH, use o MySQL Workbench para executar os comandos SQL da proxima
secao, ou localize o executavel mysql.exe da instalacao.

## 3. Criacao do banco e usuario de apresentacao

No MySQL Workbench, conectado como administrador local, execute uma unica vez:

~~~sql
CREATE DATABASE navegacao_indoor
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

CREATE USER 'navegacao_app'@'localhost'
  IDENTIFIED BY 'DEFINA_UMA_SENHA_FORTE_AQUI';

GRANT ALL PRIVILEGES ON navegacao_indoor.* TO 'navegacao_app'@'localhost';
FLUSH PRIVILEGES;
~~~

Se o Workbench informar que o banco ou usuario ja existe, nao execute comandos
de DROP. Confirme se o usuario ja possui privilegios para navegacao_indoor e
prossiga. Para uma apresentacao nova, use outro nome de banco em vez de apagar
um banco existente.

Para a senha do usuario, prefira caracteres alfanumericos longos durante a
demonstracao. Senhas com caracteres reservados em URL, como @, :, /, ? ou #,
precisam ser codificadas na DATABASE_URL.

## 4. Configuracao segura

Na raiz do repositorio, crie .env a partir de .env.example:

~~~powershell
Copy-Item .env.example .env
notepad .env
~~~

Preencha somente com valores reais do computador de apresentacao:

~~~dotenv
DATABASE_URL=mysql+pymysql://navegacao_app:SUA_SENHA@127.0.0.1:3306/navegacao_indoor?charset=utf8mb4
ADMIN_API_KEY=uma-chave-nova-com-pelo-menos-32-caracteres
ADMIN_API_KEYS={}
SECRET_KEY=outro-segredo-novo-e-nao-reutilizado
DEBUG=false
DIAGNOSTICS_RATE_LIMIT=60
DIAGNOSTICS_RATE_WINDOW_SECONDS=60
ROUTES_RATE_LIMIT=30
ROUTES_RATE_WINDOW_SECONDS=60
ROUTE_DISTANCES_RATE_LIMIT=20
ROUTE_DISTANCES_RATE_WINDOW_SECONDS=60
APP_TITLE=API Navegacao Indoor
APP_VERSION=1.0.0
~~~

DATABASE_URL seleciona o dialeto MySQL do SQLAlchemy atraves de PyMySQL.
ADMIN_API_KEY protege /api/admin; SECRET_KEY nao pode ser vazio; a aplicacao
recusa exemplos inseguros e chave administrativa com menos de 32 caracteres.
ADMIN_API_KEYS pode ficar como objeto vazio na apresentacao individual. Nunca
transmita esse arquivo por Git, pendrive publico, print ou projetor.

O script services/api/serve_mysql.py le explicitamente o .env da raiz. Por isso
este roteiro usa somente esse arquivo, e nao services/api/.env.

## 5. Instalacao e build

Na raiz do projeto:

~~~powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r services/api/requirements.txt
npm ci --prefix apps/visitor
npm ci --prefix apps/admin
npm run typecheck --prefix apps/visitor
npm run build:web --prefix apps/visitor
npm run build --prefix apps/admin
~~~

build:web gera o visitante em services/api/app/static/visitor. build gera o
painel em services/api/app/static/admin. Esses dois diretorios sao saida de
build; nunca devem ser editados manualmente.

## 6. Carga inicial e publicacao da cena final

Execute estes comandos na raiz. Eles usam explicitamente o catalogo v2:

~~~powershell
.\.venv\Scripts\python.exe services/api/seed_mini_shopping.py --catalog assets/models/mini-shopping/scene-catalog-v2.json
.\.venv\Scripts\python.exe services/api/publish_scene.py assets/models/mini-shopping/scene-catalog-v2.json
~~~

seed_mini_shopping cria tabelas, aplica ajustes compativeis e insere somente os
registros ausentes do catalogo. Ele nao deve ser usado para alterar manualmente
coordenadas ja existentes. publish_scene valida hash/tamanho do GLB, schema,
plantas, codigos, ancoras, vinculos e alcançabilidade antes de registrar a cena
publicada em services/api/app/static/models/published-scenes.json.

Se a publicacao falhar, nao contorne o erro copiando arquivos para static/models.
Leia a mensagem: ela indica divergencia entre catalogo, banco, planta ou GLB.

## 7. Inicio integrado

Com o MySQL iniciado e o .env configurado, execute:

~~~powershell
.\.venv\Scripts\python.exe services/api/serve_mysql.py
~~~

O servidor integrado escuta somente no computador local, em
http://127.0.0.1:8766. Abra:

- visitante: http://127.0.0.1:8766/?qr=MINI-ENTRADA-PRINCIPAL
- painel: http://127.0.0.1:8766/admin/
- OpenAPI: http://127.0.0.1:8766/docs
- saude: http://127.0.0.1:8766/health

Para o painel, use a mesma chave definida em ADMIN_API_KEY. Nao existe chave
padrao para esta execucao MySQL.

O processo deve ficar aberto durante toda a apresentacao. Para encerrar, use
Ctrl+C. Como o banco e MySQL, dados administrativos persistem apos reiniciar o
servidor.

## 8. Validacao obrigatoria antes da apresentacao

Com o servidor ativo, abra /health e confirme uma resposta JSON com status ok.
Depois, abra o visitante e verifique nesta ordem:

1. QR da entrada resolve uma origem e mostra o piso correto.
2. A busca localiza uma loja e a rota apresenta distancia e instrucoes.
3. A opcao sem escadas calcula rota por elevador ou informa ausencia de caminho.
4. A troca 2D/3D na web carrega o modelo; se houver falha, o 2D continua.
5. O painel abre em /admin/, aceita a chave e mostra a validacao da cena.

Tambem execute, antes de sair de casa, os testes que nao alteram o banco MySQL:

~~~powershell
.\.venv\Scripts\python.exe -m pytest services/api/tests/test_integracao_funcional.py services/api/tests/test_integracao_admin_visitante.py services/api/tests/test_seguranca_estabilidade.py -q
~~~

Esses testes usam banco isolado configurado pela suite; eles nao validam a
conexao com o MySQL de apresentacao. A confirmacao real do MySQL e iniciar
serve_mysql.py, executar seed/publicacao e acessar /health, visitante e admin.

## 9. Diagnostico rapido

| Sintoma | Causa provavel | Acao segura |
|---|---|---|
| API encerra ao iniciar | .env ausente, DATABASE_URL invalida ou chave curta | Revise os campos sem expor valores e confirme que o arquivo esta na raiz. |
| Access denied no MySQL | Usuario, senha ou host incorretos | Revise o usuario navegacao_app e seus privilegios no Workbench. |
| Unknown database | Banco ainda nao foi criado | Execute apenas CREATE DATABASE e GRANT da secao 3. |
| Cena retorna 404 | Seed ou publicacao nao executados | Rode seed_mini_shopping e publish_scene com catalogo v2. |
| Cena retorna 409 | Catalogo, GLB ou banco divergem | Nao copie artefatos manualmente; execute validacao da cena no painel e corrija a divergencia. |
| Pagina abre sem estilos ou em branco | Build nao foi gerado | Rode os dois comandos de build e reinicie serve_mysql.py. |
| Porta 8766 ocupada | Outro processo local usa a porta | Feche o processo concorrente ou altere serve_mysql.py de forma consciente e atualize os links. |
| Painel recebe 403 | X-API-Key nao coincide | Use exatamente a chave atual do .env, sem registrar a chave na documentacao. |

## 10. Estrutura do banco e chamadas que o alimentam

O banco possui as tabelas shoppings, pisos, nos, arestas, categorias, lojas,
qr_codes, auditoria e diagnosticos. Shopping possui varios pisos; cada piso
possui varios nos; arestas conectam pares de nos; uma loja e um QR apontam para
um no; lojas apontam para categorias. Auditoria guarda snapshots de mutacoes e
diagnosticos guarda somente contagens por tipo e codigo.

| Tabela | Campos essenciais | Uso no sistema |
|---|---|---|
| shoppings | id, codigo, nome, endereco, latitude, longitude, ativo | Raiz do ambiente navegavel; codigo vincula a cena publicada. |
| pisos | id, codigo, shopping_id, nome, nivel, imagem_planta_url, largura_metros, altura_metros, ativo | Define andares, ordem vertical, planta e escala fisica. |
| nos | id, codigo, piso_id, coord_x, coord_y, tipo, nome, ativo | Vertices do grafo; coordenadas normalizadas ficam entre 0 e 1. |
| arestas | id, no_origem_id, no_destino_id, distancia, bidirecional, acessivel, ativa | Trechos caminhaveis; distancia e o peso usado por Dijkstra. |
| categorias | id, nome, icone | Agrupamento de destinos para busca e filtro. |
| lojas | id, codigo, no_id, nome, categoria_id, horario_funcionamento, status_operacional, ativo | POIs; ativo controla publicacao e status informa aberto, fechado ou manutencao. |
| qr_codes | id, no_id, token, ativo | Token impresso que resolve a origem no grafo. |
| auditoria | id, usuario, motivo, entidade, registro_id, acao, antes, depois, criado_em | Historico administrativo atomico; snapshots nao incluem token QR ou credencial. |
| diagnosticos | tipo, codigo, ocorrencias, atualizado_em | Contador agregado de falhas sem dados pessoais. |

Os campos criado_em e atualizado_em, quando presentes, registram criacao e ultima
alteracao. Chaves estrangeiras mantem a hierarquia; codigo e token sao valores
estaveis de integracao, enquanto id e a chave interna usada pelos endpoints.

As chamadas publicas sao GET /api/shoppings, GET /api/shoppings/{id},
GET /api/shoppings/{id}/floors, GET /api/shoppings/{id}/navigation-state,
GET /api/shoppings/{id}/scene, GET /api/floors/{id}/graph, GET /api/pois,
GET /api/pois/{id}, GET /api/qr-codes/{token}, POST /api/routes,
GET /api/routes/distances e POST /api/diagnostics/events. Elas fazem leitura do
grafo ou escrita agregada de diagnostico; nenhuma altera cadastro pelo visitante.

As chamadas /api/admin usam X-API-Key. POST, PUT e DELETE de shoppings, floors,
nodes, edges, stores, categories e qr-codes alteram MySQL na mesma transacao da
auditoria e exigem X-Audit-Reason. GET /api/admin/session confirma a chave;
GET /api/admin/audit consulta historico; POST /api/admin/audit/{id}/restore
restaura estado compativel; GET /api/admin/diagnostics consulta contadores;
GET /api/admin/graph/validate verifica topologia; e
GET /api/admin/shoppings/{id}/scene/validation verifica compatibilidade da cena.

O detalhamento de request/response vem do OpenAPI em /docs da propria instancia,
portanto acompanha exatamente a versao que estiver em execucao.
