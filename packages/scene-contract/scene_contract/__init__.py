"""Contrato espacial versionado (1.x), compartilhado entre a API FastAPI e o exportador Blender.

Versioned spatial contract, shared by the API and Blender (stdlib only).

Responsabilidades arquiteturais:
- Definir e validar o formato do catálogo de cena (`scene-catalog.schema.json`),
  garantindo integridade estrutural, geométrica e referencial antes da publicação.
- Utilizar apenas a biblioteca padrão do Python para rodar de forma idêntica dentro
  do Python embarcado do Blender (`packages/shopping-3d`) e no servidor da API
  (`services/api/app/scene_contract.py` e `services/api/app/services/scenes.py`).
- Verificar transformações afins de pisos (`origin`, `axis_x`, `axis_y`), coordenadas
  normalizadas de âncoras (`coord_x`, `coord_y` em [0, 1]), consistência das posições 3D,
  regras de conectividade e acessibilidade de arestas, tokens de QR Code e inventário
  real do arquivo binário `.glb` (chunk JSON do formato glTF 2.0).
"""
import json
import math
import re
import struct
from pathlib import Path

# Padrão canônico para códigos persistentes (shoppings, pisos, âncoras, POIs e QR targets):
# começa com letra maiúscula e aceita até 80 caracteres alfanuméricos maiúsculos ou '_'.
CODE = re.compile(r"^[A-Z][A-Z0-9_]{0,79}$")
# Tipos de nós permitidos para conexões verticais (entre pisos diferentes).
TRANSITIONS = {"escada", "escada_rolante", "elevador"}


def finite_number(value):
    """Verifica se o valor é int ou float finito (rejeita bool, NaN e Inf).

    Observação: `type(value) in (int, float)` rejeita `bool` explicitamente porque
    `bool` é subclasse de `int` em Python (`isinstance(True, int)` seria True).

    Parâmetros:
        value: Valor arbitrário a ser inspecionado.

    Retorno:
        bool: True se for int ou float finito; False caso contrário.
    """
    return type(value) in (int, float) and math.isfinite(value)


def transform(floor, x, y):
    """Converte coordenadas normalizadas 2D (x, y) de um piso para posição 3D no mundo.

    Aplica a transformação afim definida no catálogo do piso:
        P(x, y) = origin + x * axis_x + y * axis_y

    Parâmetros:
        floor (dict): Dicionário do piso contendo os vetores 3D `origin`, `axis_x` e `axis_y`.
        x (float): Coordenada normalizada X no intervalo [0, 1].
        y (float): Coordenada normalizada Y no intervalo [0, 1].

    Retorno:
        list[float]: Coordenada 3D [X, Y, Z] esperada no espaço da cena glTF/Blender.
    """
    return [floor["origin"][i] + x * floor["axis_x"][i] + y * floor["axis_y"][i]
            for i in range(3)]


def validate_catalog(catalog):
    """Valida um catálogo de cena 1.x quanto a schema, geometria, vínculos e segurança.

    Reject malformed transforms, dangling links and unsafe asset paths.

    Regras de negócio e validações executadas:
    1. Metadados globais: `release` inteiro >= 1, `version` no padrão `1.x.y`,
       `shopping_code` válido segundo `CODE`, e `model_url` apontando exatamente para
       `/static/models/mini-shopping/mini-shopping-v{release}.glb` (evita path traversal
       ou divergência entre versão e binário).
    2. Pisos (`floors`): obrigatório existir ao menos 1; `level` int, `name` str, código
       válido, vetores 3D finitos, eixos ortogonais alinhados (`axis_x` positivo em X e
       zerado em Y/Z; `axis_y` negativo em Z e zerado em X/Y) e `origin` centralizada
       (`origin.x == -axis_x[0]/2` e `origin.z == -axis_y[2]/2`).
    3. Âncoras (`anchors`): tipo permitido, `object_name` iniciado por `NAV_`, vínculo com
       piso existente, `coord_x`/`coord_y` em [0, 1] e `position` 3D compatível com
       `transform(floor, coord_x, coord_y)` dentro de tolerância de 0.001 m.
    4. POIs (`pois`): `kind` em {loja, banheiro, entrada}, metadados não vazios e
       `anchor_code` existente em `anchors`.
    5. Arestas (`edges`): tipos booleanos estritos para `bidirectional` e `accessible`,
       extremos distintos e existentes, sem duplicatas direcionadas/bidirecionais, distância
       finita > 0; transições entre pisos só entre nós do mesmo tipo em `TRANSITIONS`, e
       transições não-elevador (escadas) não podem ser marcadas como `accessible=True`.
    6. QR Codes (`qr_codes`): cada token deve iniciar com `MINI-` e apontar para âncora válida.

    Parâmetros:
        catalog (dict): Estrutura JSON já desserializada do catálogo.

    Retorno:
        dict: O próprio dicionário `catalog` validado.

    Exceções:
        ValueError: Se qualquer regra estrutural, geométrica ou referencial falhar,
            agrupando todas as mensagens de erro separadas por `; `.
    """
    errors = []
    try:
        # 1. Validação dos metadados principais do release e caminho seguro do GLB
        if type(catalog["release"]) is not int or catalog["release"] < 1:
            errors.append("Release inválido")
        if not re.fullmatch(r"1\.\d+\.\d+", catalog["version"]):
            errors.append("Versão de contrato incompatível")
        if not CODE.fullmatch(catalog["shopping_code"]):
            errors.append("Código do shopping inválido")
        if not re.fullmatch(r"/static/models/mini-shopping/mini-shopping-v[1-9]\d*\.glb", catalog["model_url"]):
            errors.append("URL de modelo inválida")
        if catalog["model_url"] != f"/static/models/mini-shopping/mini-shopping-v{catalog['release']}.glb":
            errors.append("Modelo incompatível com o release")

        floors, anchors, pois = catalog["floors"], catalog["anchors"], catalog["pois"]
        if not floors or not anchors or not pois:
            errors.append("Catálogo vazio")

        # 2. Validação dos pisos e de seus sistemas de coordenadas locais
        for code, floor in floors.items():
            if type(floor["level"]) is not int or not isinstance(floor["name"], str):
                errors.append(f"Metadados de piso inválidos: {code}")
            if not CODE.fullmatch(code):
                errors.append(f"Piso inválido: {code}")
            for key in ("origin", "axis_x", "axis_y"):
                if len(floor[key]) != 3 or not all(finite_number(v) for v in floor[key]):
                    errors.append(f"Transform inválido: {code}/{key}")
            ax, ay = floor["axis_x"], floor["axis_y"]
            # Garante orientação padronizada do plano do piso no espaço glTF (X -> leste, -Z -> norte)
            if ax[0] <= 0 or ay[2] >= 0 or ax[1:] != [0, 0] or ay[:2] != [0, 0]:
                errors.append(f"Eixos incompatíveis: {code}")
            if floor["origin"][0] != -ax[0] / 2 or floor["origin"][2] != -ay[2] / 2:
                errors.append(f"Origem incompatível: {code}")

        # 3. Validação das âncoras de navegação e coerência entre 2D normalizado e 3D
        for code, anchor in anchors.items():
            if anchor["type"] not in TRANSITIONS | {"corredor", "loja", "entrada", "banheiro", "saida"} or not isinstance(anchor["name"], str) or not anchor["object_name"].startswith("NAV_"):
                errors.append(f"Metadados de âncora inválidos: {code}")
            if not CODE.fullmatch(code) or anchor["floor_code"] not in floors:
                errors.append(f"Âncora inválida: {code}")
            if not all(finite_number(anchor[k]) and 0 <= anchor[k] <= 1 for k in ("coord_x", "coord_y")):
                errors.append(f"Âncora fora do piso: {code}")
            expected = transform(floors[anchor["floor_code"]], anchor["coord_x"], anchor["coord_y"])
            if len(anchor["position"]) != 3 or not all(finite_number(v) for v in anchor["position"]) or any(abs(a - b) > 0.001 for a, b in zip(expected, anchor["position"])):
                errors.append(f"Posição divergente: {code}")

        # 4. Validação dos Pontos de Interesse (POIs) e vínculo com âncoras
        for code, poi in pois.items():
            if poi["kind"] not in {"loja", "banheiro", "entrada"} or not all(isinstance(poi[k], str) and poi[k] for k in ("name", "category", "object_prefix")):
                errors.append(f"Metadados de POI inválidos: {code}")
            if not CODE.fullmatch(code) or poi["anchor_code"] not in anchors or not poi["object_prefix"]:
                errors.append(f"POI inválido: {code}")

        # 5. Validação topológica das arestas, duplicidade e acessibilidade vertical
        seen = set()
        for edge in catalog["edges"]:
            a, b = edge["from"], edge["to"]
            if type(edge["bidirectional"]) is not bool or type(edge["accessible"]) is not bool:
                errors.append(f"Direção/acessibilidade inválida: {a}/{b}")
            if a not in anchors or b not in anchors or a == b:
                errors.append(f"Aresta inválida: {a}/{b}")
                continue
            # Detecta arestas duplicadas considerando também o sentido inverso em arestas bidirecionais
            if (a, b) in seen or (edge["bidirectional"] and (b, a) in seen):
                errors.append(f"Aresta duplicada: {a}/{b}")
            seen.add((a, b))
            if edge["bidirectional"]:
                seen.add((b, a))
            if not finite_number(edge["distance"]) or edge["distance"] <= 0:
                errors.append(f"Distância inválida: {a}/{b}")
            source, target = anchors[a], anchors[b]
            if source["floor_code"] != target["floor_code"]:
                if source["type"] not in TRANSITIONS or source["type"] != target["type"]:
                    errors.append(f"Transição inválida: {a}/{b}")
                if source["type"] != "elevador" and edge["accessible"]:
                    errors.append(f"Escada acessível: {a}/{b}")

        # 6. Validação dos tokens de QR Code de entrada/referência
        for token, code in catalog["qr_codes"].items():
            if code not in anchors or not token.startswith("MINI-"):
                errors.append(f"QR inválido: {token}")
    except (KeyError, TypeError, ValueError, IndexError, AttributeError) as exc:
        errors.append(f"Estrutura de catálogo inválida: {exc}")
    if errors:
        raise ValueError("; ".join(errors))
    return catalog


def load_catalog(path):
    """Lê um arquivo JSON de catálogo em disco (UTF-8) e aplica `validate_catalog`.

    Parâmetros:
        path (str | Path): Caminho do arquivo de catálogo.

    Retorno:
        dict: Catálogo validado.

    Exceções:
        OSError, json.JSONDecodeError, ValueError: Em falhas de leitura, parsing ou validação.
    """
    return validate_catalog(json.loads(Path(path).read_text(encoding="utf-8")))


def validate_model(catalog, data):
    """Valida o conteúdo real de um binário GLB (glTF 2.0) contra o catálogo.

    Check the actual GLB inventory, not only Blender's pre-export selection.

    Lê diretamente o cabeçalho binário do GLB (12 bytes) e o primeiro chunk JSON
    (8 bytes de cabeçalho do chunk + payload) para garantir que:
    - O arquivo é um glTF v2 válido com tamanho consistente.
    - Todos os POIs declarados no catálogo possuem ao menos um nó na cena cujo
      nome começa com `object_prefix`.
    - Todos os objetos listados em `exported_objects` existem na cena exportada.

    Parâmetros:
        catalog (dict): Catálogo validado contendo `pois` e `exported_objects`.
        data (bytes): Conteúdo binário completo do arquivo `.glb`.

    Exceções:
        ValueError: Se o cabeçalho GLB for inválido, houver POI ausente ou divergência
            no inventário de objetos exportados.
    """
    try:
        # Cabeçalho GLB: magic ('glTF'), versão (2), tamanho total; seguido pelo chunk 0 (JSON = 0x4E4F534A)
        magic, version, length, chunk_length, chunk_type = struct.unpack_from("<4sIIII", data)
        if magic != b"glTF" or version != 2 or length != len(data) or chunk_type != 0x4E4F534A or 20 + chunk_length > length:
            raise ValueError("Cabeçalho GLB inválido")
        scene = json.loads(data[20:20 + chunk_length])
        names = {node.get("name", "") for node in scene["nodes"]}
        for code, poi in catalog["pois"].items():
            if not any(name.startswith(poi["object_prefix"]) for name in names):
                raise ValueError(f"POI ausente no GLB: {code}")
        if not set(catalog["exported_objects"]).issubset(names):
            raise ValueError("Inventário exportado divergente do GLB")
    except (KeyError, TypeError, AttributeError, struct.error) as exc:
        raise ValueError(f"Estrutura GLB inválida: {exc}") from exc
