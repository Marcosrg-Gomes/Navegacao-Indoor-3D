"""
config.py — Configuração Central do Mini Shopping

Este é o único arquivo que o usuário precisa editar para personalizar o projeto.
Todas as dimensões estão em metros (1 unidade Blender = 1 metro).

Papel no pipeline 3D e de navegação:
  - Define a planta paramétrica de dois pavimentos (Térreo em Z = 0,0 m e
    Mezanino em Z = 4,7 m sobre laje de 0,5 m a partir de Z = 4,2 m).
  - Centraliza o catálogo das 22 lojas (E01-E06, D01-D06, ME01-ME05, MD01-MD05),
    circulação vertical (escadas rolantes, elevador panorâmico, escada monumental),
    praça de alimentação, 4 sanitários, mobiliário, iluminação e câmeras.
  - Atua como fonte única da verdade compartilhada entre os construtores Blender
    e o gerador do grafo de navegação/plantas SVG (`navigation.py`).
"""

# =============================================================================
# CONFIGURAÇÃO CENTRAL
# =============================================================================

CONFIG = {
    # Folgas mínimas de caminhabilidade (em metros) usadas na geração do grafo
    # de navegação para evitar que âncoras colidam com portas, vãos ou móveis.
    "navigation": {
        "door_clearance": 0.6,        # Afastamento frontal da âncora até a soleira/porta
        "front_bridge_clearance": 1.0, # Folga entre a travessia e a borda do átrio
        "rear_side_clearance": 1.0,   # Corredor lateral externo à praça de alimentação
        "landing_clearance": 0.6,     # Folga de desembarque no elevador e escadas rolantes
    },
    # Coordenadas e dimensões dos equipamentos de circulação vertical no átrio central.
    "vertical_circulation": {
        "escalators": {
            "start_y": -4.5,          # Início da rampa no térreo (eixo Y, em metros)
            "length": 9.0,            # Projeção horizontal da rampa até Y = +4,5 m
            "width": 1.2,             # Largura útil de cada escada rolante
            "spacing": 0.3,           # Vão entre as escadas de subida (E) e descida (D)
            "platform_length": 1.2,   # Comprimento dos patamares de entrada/saída
        },
        "elevator": {"x": 0.0, "y": 8.5, "radius": 1.4},  # Torre cilíndrica ao norte do átrio
    },
    # Dimensões dos blocos sanitários no fundo do Térreo ("T") e Mezanino ("M").
    "restroom_layout": {
        "T": {"width": 6.4, "depth": 5.2, "back_margin": 0.8, "side_margin": 0.2, "door_offset": 1.6},
        "M": {"width": 5.6, "depth": 4.6, "back_margin": 0.4, "side_margin": 0.15, "door_offset": 1.35},
    },

    # -------------------------------------------------------------------------
    # Dimensões gerais do shopping
    # -------------------------------------------------------------------------
    "shopping": {
        "width": 30.0,          # Largura total (eixo X)
        "length": 60.0,         # Comprimento total (eixo Y)
        "height": 9.2,          # Altura total do edifício (2 pavimentos)
        "wall_thickness": 0.3,  # Espessura das paredes externas
        "floor_thickness": 0.2, # Espessura da laje do piso
        "ceiling_thickness": 0.2, # Espessura do teto
    },

    # -------------------------------------------------------------------------
    # Corredor central
    # -------------------------------------------------------------------------
    "corridor": {
        "width": 8.0,           # Largura do corredor (eixo X)
    },

    # -------------------------------------------------------------------------
    # Mezanino (segundo pavimento)
    # -------------------------------------------------------------------------
    "mezzanine": {
        "height": 4.2,          # Altura onde começa a laje (pé-direito térreo)
        "slab_thickness": 0.5,  # Espessura da laje estrutural
        "floor_z": 4.7,         # Z do piso caminhável (height + slab_thickness)
        # A largura da passarela é derivada do corredor e do vão do átrio.
        "atrium_opening": 5.0,  # Largura do vão central aberto (= corredor - 2*guarda-corpo)
        "guardrail_height": 1.1, # Altura do guarda-corpo de vidro
        "guardrail_thickness": 0.04, # Espessura do vidro do guarda-corpo
        "ceiling_height": 9.2,  # Teto do piso superior (= shopping.height)
        "count_per_side": 5,    # Lojas por lado no mezanino
    },

    # -------------------------------------------------------------------------
    # Lojas (térreo e mezanino) — Catálogo individual de dimensões e segmentos
    # -------------------------------------------------------------------------
    "stores": {
        "count_per_side": 6,       # Quantidade padrão por lado no térreo
        "default_width": 4.5,
        "default_depth": 8.0,
        "width": 4.5,              # Mantido para retrocompatibilidade
        "depth": 8.0,
        "wall_thickness": 0.15,    # Espessura das paredes divisórias entre lojas
        "storefront_height": 3.0,  # Altura da vitrine de vidro
        "door_width": 1.4,         # Largura da porta da loja
        "door_height": 2.6,        # Altura da porta da loja
        "sign_height": 0.8,        # Altura do letreiro acima da vitrine
        "start_offset": 6.0,       # Offset de início das lojas a partir da entrada (eixo Y)
    },

    "store_catalog": [
        # TÉRREO ESQUERDO (E01 a E06) — Âncoras e Lojas Especiais
        {"code": "E01", "brand": "ADIDAS",          "category": "ESPORTE",     "width": 7.2, "depth": 9.0, "recuo": 0.0,  "floor": "MAT_Piso_Esporte", "is_anchor": True},
        {"code": "E02", "brand": "AREZZO",          "category": "MODA",        "width": 5.0, "depth": 8.5, "recuo": 0.25, "floor": "MAT_Madeira",      "is_anchor": False},
        {"code": "E03", "brand": "CALVIN KLEIN",    "category": "MODA",        "width": 4.8, "depth": 8.5, "recuo": 0.20, "floor": "MAT_Madeira",      "is_anchor": False},
        {"code": "E04", "brand": "NATURA",          "category": "BELEZA",      "width": 4.5, "depth": 7.0, "recuo": 0.0,  "floor": "MAT_Piso_Mezanino", "is_anchor": False},
        {"code": "E05", "brand": "CENTAURO",        "category": "ESPORTE",     "width": 6.5, "depth": 9.0, "recuo": 0.0,  "floor": "MAT_Piso_Esporte", "is_anchor": True},
        {"code": "E06", "brand": "CHILLI BEANS",    "category": "JOIAS",       "width": 3.2, "depth": 6.5, "recuo": 0.0,  "floor": "MAT_Marmore",      "is_anchor": False},

        # TÉRREO DIREITO (D01 a D06)
        {"code": "D01", "brand": "C&A",             "category": "MODA",        "width": 8.0, "depth": 9.5, "recuo": 0.0,  "floor": "MAT_Madeira",      "is_anchor": True},
        {"code": "D02", "brand": "ANACAPRI",        "category": "MODA",        "width": 5.0, "depth": 8.5, "recuo": 0.20, "floor": "MAT_Madeira",      "is_anchor": False},
        {"code": "D03", "brand": "MAHOGANY",        "category": "BELEZA",      "width": 4.5, "depth": 7.0, "recuo": 0.0,  "floor": "MAT_Piso_Mezanino", "is_anchor": False},
        {"code": "D04", "brand": "CASA DAS ALIANÇAS","category": "JOIAS",      "width": 3.5, "depth": 6.5, "recuo": 0.0,  "floor": "MAT_Marmore",      "is_anchor": False},
        {"code": "D05", "brand": "REALME",          "category": "TECH",        "width": 3.8, "depth": 7.0, "recuo": 0.0,  "floor": "MAT_Piso_Tech",    "is_anchor": False},
        {"code": "D06", "brand": "SESTINI",         "category": "MODA",        "width": 4.5, "depth": 8.0, "recuo": 0.15, "floor": "MAT_Madeira",      "is_anchor": False},

        # MEZANINO ESQUERDO (ME01 a ME05)
        {"code": "ME01", "brand": "BURGER KING",    "category": "GASTRONOMIA", "width": 7.5, "depth": 5.5, "recuo": 0.0,  "floor": "MAT_Piso_Praca",   "is_anchor": True},
        {"code": "ME02", "brand": "CACAU SHOW",     "category": "GASTRONOMIA", "width": 3.5, "depth": 5.0, "recuo": 0.0,  "floor": "MAT_Piso_Praca",   "is_anchor": False},
        {"code": "ME03", "brand": "BACIO DI LATTE", "category": "GASTRONOMIA", "width": 4.2, "depth": 5.5, "recuo": 0.0,  "floor": "MAT_Piso_Praca",   "is_anchor": False},
        {"code": "ME04", "brand": "SMART FIT",      "category": "ESPORTE",     "width": 6.5, "depth": 8.5, "recuo": 0.0,  "floor": "MAT_Piso_Esporte", "is_anchor": True},
        {"code": "ME05", "brand": "YOUCOM",         "category": "MODA",        "width": 4.5, "depth": 8.0, "recuo": 0.20, "floor": "MAT_Madeira",      "is_anchor": False},

        # MEZANINO DIREITO (MD01 a MD05)
        {"code": "MD01", "brand": "AMOR AOS PEDAÇOS","category": "GASTRONOMIA","width": 3.5, "depth": 5.0, "recuo": 0.0,  "floor": "MAT_Piso_Praca",   "is_anchor": False},
        {"code": "MD02", "brand": "AMERICAN COOKIES","category": "GASTRONOMIA","width": 4.0, "depth": 5.5, "recuo": 0.0,  "floor": "MAT_Piso_Praca",   "is_anchor": False},
        {"code": "MD03", "brand": "SANTA LOLLA",    "category": "MODA",        "width": 4.5, "depth": 8.0, "recuo": 0.20, "floor": "MAT_Madeira",      "is_anchor": False},
        {"code": "MD04", "brand": "ARTWALK",        "category": "MODA",        "width": 5.0, "depth": 8.5, "recuo": 0.15, "floor": "MAT_Madeira",      "is_anchor": False},
        {"code": "MD05", "brand": "CARTER'S",       "category": "MODA",        "width": 4.5, "depth": 8.0, "recuo": 0.0,  "floor": "MAT_Madeira",      "is_anchor": False},
    ],

    # -------------------------------------------------------------------------
    # Praça de alimentação (agora no mezanino - piso superior)
    # -------------------------------------------------------------------------
    "food_court": {
        "width": 20.0,          # Largura da praça de alimentação (eixo X)
        "depth": 10.0,          # Profundidade (eixo Y)
        "table_count": 8,       # Número de mesas
        "table_spacing": 2.0,   # Espaçamento entre mesas
        # Posição Y: calculada automaticamente a partir do fundo
        "offset_from_back": 2.0,
    },

    # -------------------------------------------------------------------------
    # Entrada principal (frente do shopping)
    # -------------------------------------------------------------------------
    "entrance": {
        "width": 6.0,           # Largura da abertura da entrada
        "height": 3.5,          # Altura da abertura da entrada
        "depth": 3.0,           # Profundidade do hall de entrada
        "canopy_depth": 2.0,    # Profundidade da marquise externa
        "canopy_height": 0.15,  # Espessura da marquise
    },

    # -------------------------------------------------------------------------
    # Escada monumental (2 lances para o mezanino)
    # -------------------------------------------------------------------------
    "stairs": {
        "width": 3.5,           # Largura da escada
        "step_count": 26,       # Número total de degraus (13 por lance)
        "step_height": 0.18,    # Altura de cada degrau
        "step_depth": 0.28,     # Profundidade do degrau
        "landing_z": 2.35,      # Altura do patamar intermediário
        # Posição: lado direito do fundo
        "position_offset_x": 5.5,  # Deslocamento a partir do centro (eixo X)
        "position_offset_y": 6.0,  # Deslocamento a partir do fundo (eixo Y)
    },

    # -------------------------------------------------------------------------
    # Sanitários
    # -------------------------------------------------------------------------
    "restrooms": {
        "width": 8.0,           # Largura total (masc + fem)
        "depth": 5.0,           # Profundidade
        "wall_thickness": 0.15, # Paredes internas
        "door_width": 1.2,      # Porta dos sanitários
        "door_height": 2.4,     # Altura da porta
        # Posição: lado esquerdo do fundo
        "position_offset_x": -6.0,
        "position_offset_y": 8.0,
    },

    # -------------------------------------------------------------------------
    # Quiosques no corredor térreo
    # -------------------------------------------------------------------------
    "kiosks": {
        "y_positions": [-16.0, -9.0, 14.0],
        "count": 3,             # Número de quiosques
        "width": 2.5,           # Largura do quiosque (eixo X)
        "depth": 2.0,           # Profundidade do quiosque (eixo Y)
        "height": 1.1,          # Altura do balcão
        "canopy_height": 0.08,  # Espessura da cobertura do quiosque
        "names": ["A Kombinha", "Açailand", "Acium"],
        "colors": [
            (1.0, 0.44, 0.26, 1.0),  # A Kombinha — Laranja Retrô
            (0.49, 0.34, 0.76, 1.0),  # Açailand — Roxo Açaí
            (0.50, 0.87, 0.92, 1.0),  # Acium — Azul Aço Prateado
        ],
    },

    # -------------------------------------------------------------------------
    # Mobiliário do corredor
    # -------------------------------------------------------------------------
    "furniture": {
        "bench_count": 6,       # Bancos no corredor
        "bench_length": 2.0,    # Comprimento de cada banco
        "bench_width": 0.5,     # Largura do banco
        "bench_height": 0.45,   # Altura do assento
        "bin_count": 8,         # Lixeiras
        "bin_radius": 0.2,      # Raio da lixeira
        "bin_height": 0.9,      # Altura da lixeira
        "planter_count": 6,     # Vasos de plantas
        "planter_radius": 0.35, # Raio do vaso
        "planter_height": 0.5,  # Altura do vaso
        "plant_height": 0.8,    # Altura da planta acima do vaso
    },

    # -------------------------------------------------------------------------
    # Mesas da praça de alimentação
    # -------------------------------------------------------------------------
    "tables": {
        "table_width": 0.9,     # Largura da mesa
        "table_length": 0.9,    # Comprimento da mesa
        "table_height": 0.75,   # Altura da mesa
        "chair_size": 0.45,     # Tamanho do assento da cadeira
        "chair_height": 0.45,   # Altura do assento
        "chairs_per_table": 4,  # Cadeiras por mesa
    },

    # -------------------------------------------------------------------------
    # Iluminação
    # -------------------------------------------------------------------------
    "lighting": {
        # Luzes gerais do corredor (térreo)
        "general_count": 10,        # Pontos de luz no corredor térreo
        "general_energy": 2500.0,   # Potência calibrada em Watts
        "general_size": 2.5,        # Área de emissão ampliada
        "general_height_offset": 0.15,
        # Luzes do mezanino
        "mezzanine_count": 8,       # Pontos de luz no corredor superior
        "mezzanine_energy": 2000.0,
        # Luzes das lojas
        "store_energy": 850.0,      # Potência de vitrine em Watts
        "store_light_type": "POINT",
        "store_height_offset": 0.4,
        # Sol zenital através da claraboia
        "sun_energy": 3.5,          # Intensidade do Sol
        "sun_angle": 0.5,
        # Pendentes esculturais (Halo Rings) no átrio
        "pendant_count": 5,         # Número de pendentes
        "pendant_energy": 500.0,    # Emissão dos pendentes
        # Fitas LED na laje do mezanino
        "led_strip_energy": 200.0,
        # Luz ambiente (World)
        "world_strength": 0.8,
        "world_color": (0.85, 0.90, 0.98), # Azul celeste suave
    },

    # -------------------------------------------------------------------------
    # Câmeras
    # -------------------------------------------------------------------------
    "cameras": {
        "focal_length": 35,         # Distância focal padrão (mm)
        "clip_end": 200.0,          # Distância máxima de visão
        "views": {
            "entrada": {
                "location": (0.0, -35.0, 2.5),
                "rotation": (90.0, 0.0, 0.0),
            },
            "corredor": {
                "location": (0.0, -20.0, 1.7),
                "rotation": (90.0, 0.0, 0.0),
            },
            "aerea": {
                "location": (25.0, -40.0, 38.0),
                "rotation": (55.0, 0.0, 45.0),
                "focal_length": 28,
            },
            "praca": {
                # Câmera na praça de alimentação (agora no mezanino)
                "location": (0.0, 22.0, 6.7),
                "rotation": (90.0, 0.0, 180.0),
            },
            "mezanino": {
                # Vista do balcão do mezanino (Balcony View)
                "location": (-3.5, -5.0, 5.8),
                "rotation": (80.0, 0.0, -30.0),
            },
            "wormseye": {
                # Vista de baixo para cima no átrio
                "location": (0.0, 0.0, 0.4),
                "rotation": (0.0, 0.0, 0.0),
                "focal_length": 18,
            },
        },
    },


    # -------------------------------------------------------------------------
    # Materiais — Cores base em RGB linear (0.0–1.0)
    # -------------------------------------------------------------------------
    "materials": {
        "MAT_Faixa_Orientacao": {
            "color": (0.08, 0.43, 0.46, 1.0),
            "roughness": 0.8,
            "metallic": 0.0,
        },
        "MAT_Espelho": {
            "color": (0.95, 0.95, 0.95, 1.0),
            "roughness": 0.03,
            "metallic": 1.0,
        },
        "MAT_Piso_Shopping": {
            "color": (0.84, 0.91, 0.89, 1.0),
            "roughness": 0.3,
            "metallic": 0.0,
            "specular": 0.5,
        },
        "MAT_Piso_Loja": {
            "color": (0.45, 0.45, 0.45, 1.0),  # Cinza médio
            "roughness": 0.4,
            "metallic": 0.0,
            "specular": 0.3,
        },
        "MAT_Piso_Praca": {
            "color": (0.64, 0.38, 0.22, 1.0),  # Terracota
            "roughness": 0.6,
            "metallic": 0.0,
            "specular": 0.1,
        },
        "MAT_Piso_Mezanino": {
            "color": (0.87, 0.92, 0.91, 1.0),
            "roughness": 0.25,
            "metallic": 0.0,
            "specular": 0.55,
        },
        "MAT_Parede": {
            "color": (0.88, 0.88, 0.88, 1.0),  # Branco off-white
            "roughness": 0.8,
            "metallic": 0.0,
            "specular": 0.1,
        },
        "MAT_Teto": {
            "color": (0.95, 0.95, 0.95, 1.0),  # Branco quase puro
            "roughness": 0.9,
            "metallic": 0.0,
            "specular": 0.05,
        },
        "MAT_Vidro": {
            "color": (0.92, 0.96, 1.0, 1.0),     # Cristalino límpido
            "roughness": 0.01,
            "metallic": 0.0,
            "specular": 0.85,
            "transmission": 0.98,               # Alta transmissão límpida
            "ior": 1.52,
        },
        "MAT_Metal": {
            "color": (0.6, 0.6, 0.6, 1.0),     # Cinza metálico
            "roughness": 0.15,
            "metallic": 1.0,
            "specular": 0.9,
        },
        "MAT_Madeira": {
            "color": (0.42, 0.26, 0.07, 1.0),  # Marrom madeira
            "roughness": 0.7,
            "metallic": 0.0,
            "specular": 0.1,
        },
        "MAT_Banco_Madeira": {
            "color": (0.55, 0.32, 0.17, 1.0),  # Marrom claro
            "roughness": 0.65,
            "metallic": 0.0,
            "specular": 0.1,
        },
        "MAT_Planta": {
            "color": (0.10, 0.30, 0.08, 1.0),  # Verde escuro
            "roughness": 0.9,
            "metallic": 0.0,
            "specular": 0.0,
        },
        "MAT_Vaso": {
            "color": (0.55, 0.28, 0.12, 1.0),  # Terracota escuro
            "roughness": 0.7,
            "metallic": 0.0,
            "specular": 0.1,
        },
        "MAT_Lixeira": {
            "color": (0.15, 0.15, 0.15, 1.0),  # Cinza escuro
            "roughness": 0.4,
            "metallic": 0.5,
            "specular": 0.4,
        },
        "MAT_Letreiro": {
            "color": (1.0, 1.0, 1.0, 1.0),     # Branco emissor
            "roughness": 0.5,
            "emission": (1.0, 0.95, 0.8),       # Emissão levemente quente
            "emission_strength": 3.0,
        },
        "MAT_Porta": {
            "color": (0.30, 0.30, 0.32, 1.0),  # Cinza escuro (alumínio anodizado)
            "roughness": 0.2,
            "metallic": 0.8,
            "specular": 0.7,
        },
        "MAT_Fachada_Loja": {
            "color": (0.20, 0.20, 0.22, 1.0),  # Cinza muito escuro
            "roughness": 0.3,
            "metallic": 0.6,
            "specular": 0.6,
        },
        "MAT_Pendente": {
            "color": (1.0, 0.85, 0.5, 1.0),    # Dourado quente
            "roughness": 0.1,
            "emission": (1.0, 0.85, 0.5),
            "emission_strength": 5.0,
        },
        "MAT_LED": {
            "color": (0.9, 0.95, 1.0, 1.0),    # Branco frio LED
            "roughness": 0.5,
            "emission": (0.9, 0.95, 1.0),
            "emission_strength": 2.5,
        },
        "MAT_Escada_Rolante": {
            "color": (0.5, 0.5, 0.55, 1.0),    # Cinza aço
            "roughness": 0.2,
            "metallic": 0.9,
            "specular": 0.8,
        },
        "MAT_Elevador_Vidro": {
            "color": (0.75, 0.88, 1.0, 1.0),   # Azul vidro mais saturado
            "roughness": 0.0,
            "metallic": 0.0,
            "transmission": 0.90,
            "ior": 1.45,
        },
        "MAT_Laje_Mezanino": {
            "color": (0.80, 0.80, 0.80, 1.0),  # Cinza concreto
            "roughness": 0.85,
            "metallic": 0.0,
            "specular": 0.05,
        },
        "MAT_Quartzo": {
            "color": (0.92, 0.90, 0.86, 1.0),  # Quartzo claro
            "roughness": 0.12,
            "metallic": 0.0,
            "specular": 0.75,
        },
        "MAT_Marmore": {
            "color": (0.88, 0.86, 0.82, 1.0),  # Mármore polido
            "roughness": 0.08,
            "metallic": 0.0,
            "specular": 0.85,
        },
        "MAT_Aluminio_Escovado": {
            "color": (0.72, 0.73, 0.75, 1.0),  # Alumínio escovado
            "roughness": 0.35,
            "metallic": 1.0,
            "specular": 0.6,
        },
        "MAT_Vidro_Escurecido": {
            "color": (0.08, 0.08, 0.10, 1.0),  # Vidro fumê
            "roughness": 0.02,
            "metallic": 0.0,
            "specular": 0.9,
            "transmission": 0.55,
            "ior": 1.52,
            "alpha": 0.75,
        },
        "MAT_Acolchoado": {
            "color": (0.78, 0.72, 0.65, 1.0),  # Estofado bege
            "roughness": 0.85,
            "metallic": 0.0,
            "specular": 0.05,
        },
        "MAT_Louca": {
            "color": (0.96, 0.96, 0.95, 1.0),  # Louça sanitária
            "roughness": 0.08,
            "metallic": 0.0,
            "specular": 0.7,
        },
        "MAT_Piso_Tech": {
            "color": (0.08, 0.08, 0.09, 1.0),
            "roughness": 0.15,
            "metallic": 0.0,
            "specular": 0.7,
        },
        "MAT_Piso_Esporte": {
            "color": (0.18, 0.18, 0.18, 1.0),
            "roughness": 0.6,
            "metallic": 0.0,
            "specular": 0.15,
        },
        "MAT_Roupa_1": {
            "color": (0.70, 0.12, 0.12, 1.0),
            "roughness": 0.95,
            "metallic": 0.0,
            "specular": 0.0,
        },
        "MAT_Roupa_2": {
            "color": (0.08, 0.18, 0.55, 1.0),
            "roughness": 0.95,
            "metallic": 0.0,
            "specular": 0.0,
        },
        "MAT_Roupa_3": {
            "color": (0.88, 0.88, 0.88, 1.0),
            "roughness": 0.95,
            "metallic": 0.0,
            "specular": 0.0,
        },
        "MAT_Couro": {
            "color": (0.15, 0.08, 0.04, 1.0),
            "roughness": 0.35,
            "metallic": 0.0,
            "specular": 0.3,
        },
        "MAT_Inox": {
            "color": (0.78, 0.78, 0.80, 1.0),
            "roughness": 0.08,
            "metallic": 1.0,
            "specular": 0.9,
        },
        "MAT_Veludo": {
            "color": (0.05, 0.05, 0.12, 1.0),
            "roughness": 0.98,
            "metallic": 0.0,
            "specular": 0.0,
        },
        "MAT_Grelha_Ar": {
            "color": (0.72, 0.72, 0.72, 1.0),
            "roughness": 0.4,
            "metallic": 0.8,
            "specular": 0.5,
        },
    },

    # -------------------------------------------------------------------------
    # Flags de controle de execução (o que gerar)
    # -------------------------------------------------------------------------
    "features": {
        "architecture": True,
        "entrance": True,
        "stairs": True,
        "mezzanine": True,       # Laje do mezanino e passarelas
        "guardrails": True,      # Guarda-corpo de vidro
        "vertical_circulation": True,  # Escadas rolantes + elevador
        "kiosks": True,          # Quiosques no corredor térreo
        "stores": True,
        "store_floors": True,    # Pisos internos por segmento
        "store_ceilings": True,  # Sancas perimetrais por loja
        "areas": True,           # Praça de alimentação + sanitários
        "furniture": True,       # Bancos, lixeiras, vasos
        "decoration": True,      # Letreiros 3D, marcas exclusivas
        "pendants": True,        # Pendentes esculturais no átrio
        "lighting": True,
        "cameras": True,
    },
}

# =============================================================================
# CONSTANTES DERIVADAS (calculadas automaticamente a partir do CONFIG)
# Não edite esta seção — é calculada automaticamente.
# =============================================================================

def validate_config(cfg: dict) -> None:
    """
    Valida os valores básicos antes de calcular o layout derivado.

    Garante que dimensões estruturais principais sejam estritamente positivas
    e que a cota caminhável do mezanino (`mezzanine.floor_z`) fique acima da
    base da laje estrutural (`mezzanine.height`).

    Args:
        cfg: Dicionário de configuração no formato de `CONFIG`.

    Raises:
        ValueError: Se qualquer dimensão obrigatória for <= 0 ou a cota do
            piso do mezanino estiver inconsistente com a laje.
    """
    positive_dimensions = (
        ("shopping.width", cfg["shopping"]["width"]),
        ("shopping.length", cfg["shopping"]["length"]),
        ("shopping.height", cfg["shopping"]["height"]),
        ("corridor.width", cfg["corridor"]["width"]),
        ("entrance.depth", cfg["entrance"]["depth"]),
        ("stores.wall_thickness", cfg["stores"]["wall_thickness"]),
    )
    invalid = [name for name, value in positive_dimensions if value <= 0]
    if invalid:
        raise ValueError(f"Configurações devem ser positivas: {', '.join(invalid)}.")
    if cfg["mezzanine"]["floor_z"] <= cfg["mezzanine"]["height"]:
        raise ValueError("mezzanine.floor_z deve estar acima da laje estrutural.")


def get_derived(cfg: dict) -> dict:
    """
    Calcula dimensões derivadas para evitar repetição de cálculos nos módulos.
    Retorna um dicionário com valores prontos para uso.

    Inclui meias dimensões do edifício, limites do vão do átrio central,
    largura e centros das passarelas do mezanino e o dicionário
    `store_positions` com coordenadas 3D exatas (em metros) de cada uma das
    22 lojas ao longo dos lados Esquerdo ("E", X < 0) e Direito ("D", X > 0).

    Args:
        cfg: Dicionário de configuração no formato de `CONFIG`.

    Returns:
        Dicionário com constantes derivadas e posições individuais das lojas.

    Raises:
        ValueError: Se o vão do átrio inviabilizar passarelas, se houver códigos
            de loja duplicados ou se alguma loja exceder as paredes externas.
    """
    validate_config(cfg)
    s = cfg["shopping"]
    c = cfg["corridor"]
    st = cfg["stores"]
    mz = cfg["mezzanine"]
    catalog = cfg.get("store_catalog", [])

    half_l = s["length"] / 2.0
    half_w = s["width"] / 2.0
    div_t = st.get("wall_thickness", 0.15)
    # Início da primeira loja no eixo Y após o hall de entrada frontal (Sul).
    start_y = -half_l + cfg["entrance"]["depth"] + st["start_offset"]
    atrium_half_width = mz["atrium_opening"] / 2.0
    # Cada passarela do mezanino ocupa a faixa entre o vão do átrio e a vitrine.
    walkway_width = c["width"] / 2.0 - atrium_half_width
    atrium_start_y = -half_l + s["wall_thickness"] + cfg["entrance"]["depth"] + st["start_offset"]
    atrium_end_y = (
        half_l
        - s["wall_thickness"]
        - cfg["food_court"]["depth"]
        - cfg["food_court"]["offset_from_back"]
        - 2.0
    )
    if walkway_width <= 0 or atrium_half_width <= 0 or atrium_end_y <= atrium_start_y:
        raise ValueError(
            "O vão do átrio deve deixar passarelas laterais e comprimento livre positivos."
        )

    catalog_by_code = {item["code"]: item for item in catalog}

    if len(catalog_by_code) != len(catalog):
        raise ValueError("O catálogo contém códigos de loja duplicados.")

    def compute_positions(side_code, is_mz):
        """Calcula retângulos e âncoras de vitrine para uma fileira de lojas."""
        corridor_half = c["width"] / 2.0
        # Lado E fica em X negativo (Oeste); lado D em X positivo (Leste).
        sign = -1 if side_code == "E" else 1
        count = mz["count_per_side"] if is_mz else st["count_per_side"]
        prefix = "M" if is_mz else ""
        res = {}
        curr_y = start_y
        for idx in range(count):
            code = f"{prefix}{side_code}{idx + 1:02d}"
            item = catalog_by_code.get(code, {})
            w = item.get("width", st["default_width"])
            d = item.get("depth", st["default_depth"])
            recuo = item.get("recuo", 0.0)
            if w <= 0 or d <= 0 or not 0 <= recuo < d:
                raise ValueError(f"Loja {code}: dimensões ou recuo inválidos.")
            if corridor_half + d + div_t > half_w - s["wall_thickness"]:
                raise ValueError(f"Loja {code}: profundidade ultrapassa a parede externa.")
            if curr_y + w + div_t > half_l - s["wall_thickness"]:
                raise ValueError(f"Loja {code}: comprimento ultrapassa o fundo do shopping.")
            cy = curr_y + w / 2.0

            inner_x = sign * corridor_half
            # Quando há recuo arquitetônico, a vitrine avança para dentro da loja.
            vitrine_x = inner_x + (sign * recuo if recuo > 0 else 0.0)
            outer_x = sign * (corridor_half + d)
            center_x = (inner_x + outer_x) / 2.0

            res[code] = {
                "code": code,
                "brand": item.get("brand", code),
                "category": item.get("category", "MODA"),
                "store_width": w,
                "store_depth": d,
                "recuo": recuo,
                "floor_mat": item.get("floor", "MAT_Madeira"),
                "is_anchor": item.get("is_anchor", False),
                "center_y": cy,
                "start_y": curr_y,
                "end_y": curr_y + w,
                "inner_x": inner_x,
                "outer_x": outer_x,
                "center_x": center_x,
                "vitrine_x": vitrine_x,
                "is_mezzanine": is_mz,
                "side": side_code,
            }
            # Avança no eixo Y somando a testada da loja e a divisória interna.
            curr_y += w + div_t
        return res

    store_positions = {}
    for is_mz in (False, True):
        for side in ("E", "D"):
            store_positions.update(compute_positions(side, is_mz))

    store_side_width = half_w - c["width"] / 2.0 - s["wall_thickness"]

    def row_length(is_mz):
        """Retorna a extensão total ocupada pelas lojas de um pavimento."""
        return max(
            (p["end_y"] - start_y for p in store_positions.values() if p["is_mezzanine"] == is_mz),
            default=0.0,
        )

    return {
        "half_length": half_l,
        "half_width": half_w,
        "store_side_width": store_side_width,
        "store_row_length": row_length(False),
        "mz_row_length": row_length(True),
        "corridor_center_x": 0.0,
        "left_store_inner_x": -(c["width"] / 2.0),
        "right_store_inner_x": (c["width"] / 2.0),
        "store_start_y": start_y,
        "back_wall_y": half_l - s["wall_thickness"],
        "front_wall_y": -half_l + s["wall_thickness"],
        # Catálogo e posições individuais
        "store_catalog_by_code": catalog_by_code,
        "store_positions": store_positions,
        # Mezanino
        "mz_floor_z": mz["floor_z"],
        "mz_slab_z": mz["height"],
        "mz_ceiling_z": mz["ceiling_height"],
        "mz_atrium_start_y": atrium_start_y,
        "mz_atrium_end_y": atrium_end_y,
        "mz_walkway_width": walkway_width,
        # Passarelas do mezanino: X dos centros
        "mz_left_center_x": -(atrium_half_width + walkway_width / 2.0),
        "mz_right_center_x": +(atrium_half_width + walkway_width / 2.0),
        # Inner X do corredor (face interna da passarela)
        "mz_corridor_left_x": -atrium_half_width,
        "mz_corridor_right_x": +atrium_half_width,
    }


def get_navigation_layout(cfg=None):
    """
    Deriva pontos de conexão do grafo de navegação e metadados dos sanitários.

    Calcula as coordenadas Y de embarque/desembarque das escadas rolantes, do
    saguão do elevador panorâmico, das passarelas de cruzamento do átrio e da
    travessia traseira, além da posição das portas dos 4 banheiros (2 no
    térreo e 2 no mezanino).

    Args:
        cfg: Dicionário de configuração opcional (usa `CONFIG` se omitido).

    Returns:
        Dicionário com cotas Y da circulação vertical e lista `restrooms`.
    """
    cfg = cfg or CONFIG
    d = get_derived(cfg)
    esc = cfg["vertical_circulation"]["escalators"]
    lift = cfg["vertical_circulation"]["elevator"]
    nav = cfg["navigation"]
    # Centro aproximado do patamar superior das escadas rolantes no mezanino.
    top_y = esc["start_y"] + esc["length"] + esc["platform_length"] / 2
    # Ponto de espera à frente do eixo do elevador (face sul da torre cilíndrica).
    lobby_y = lift["y"] - lift["radius"] - nav["landing_clearance"]
    restrooms = []
    for prefix in ("T", "M"):
        wc = cfg["restroom_layout"][prefix]
        front_y = d["back_wall_y"] - wc["depth"] - wc["back_margin"]
        for side, sex in [(-1, "MASC"), (1, "FEM")]:
            suffix = sex if prefix == "T" else ("MASC_PCD" if side < 0 else "FEM_FAMILIA")
            center_x = side * (
                d["half_width"]
                - cfg["shopping"]["wall_thickness"]
                - wc["width"] / 2
                - wc["side_margin"]
            )
            code = f"BANHEIRO_{prefix}_{suffix}"
            restrooms.append(
                dict(
                    wc,
                    prefix=prefix,
                    side=side,
                    code=code,
                    center_x=center_x,
                    front_y=front_y,
                    door_x=center_x - side * wc["door_offset"],
                    anchor_code=f"{prefix}_BANHEIRO_{suffix}",
                    nav_object=f"NAV_{code}",
                    object_prefix=(
                        f"AREA_WC_{prefix}_{'Masc' if side < 0 else 'Fem'}"
                        + (
                            "_PCD"
                            if prefix == "M" and side < 0
                            else "_Familia"
                            if prefix == "M"
                            else ""
                        )
                    ),
                    name=(
                        ("Banheiro masculino" if side < 0 else "Banheiro feminino")
                        + (
                            " — térreo"
                            if prefix == "T"
                            else " PCD — mezanino"
                            if side < 0
                            else " / família — mezanino"
                        )
                    ),
                )
            )
    return {
        "escalator_bottom_y": esc["start_y"] - esc["platform_length"] - nav["landing_clearance"],
        "escalator_top_y": top_y,
        "lobby_y": lobby_y,
        "elevator_x": lift["x"],
        "bridge_start_y": esc["start_y"] + esc["length"],
        "bridge_end_y": lift["y"] - lift["radius"],
        "rear_crossing_y": d["mz_atrium_end_y"] + nav["front_bridge_clearance"],
        "restrooms": restrooms,
    }


DERIVED = get_derived(CONFIG)


# =============================================================================
# OPÇÕES DE EXECUÇÃO
# Controla o que será gerado quando o main.py for executado.
# =============================================================================

RUN_OPTIONS = {
    "clear_project_collections": True,  # Limpar coleções antes de recriar
    "setup_scene": True,                # Configurar unidades e engine
    "create_materials": True,
    "create_architecture": True,
    "create_entrance": True,
    "create_stairs": True,
    "create_mezzanine": True,           # Laje e passarelas do mezanino
    "create_guardrails": True,          # Guarda-corpos de vidro
    "create_vertical_circulation": True, # Escadas rolantes + elevador
    "create_kiosks": True,              # Quiosques no corredor
    "create_stores": True,
    "create_areas": True,
    "create_furniture": True,
    "create_decoration": True,
    "create_pendants": True,            # Pendentes esculturais
    "create_lighting": True,
    "create_cameras": True,
}
