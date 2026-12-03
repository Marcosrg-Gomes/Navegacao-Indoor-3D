"""Ponte de importação do contrato espacial compartilhado (`packages/scene-contract`) na API.

Load the shared, dependency-free contract from the monorepo.

Responsabilidades arquiteturais:
- Localizar a raiz do monorepo e expor no `sys.path` o pacote `scene_contract` sem exigir
  instalação editável separada, garantindo que `services/api` e `packages/shopping-3d`
  executem exatamente o mesmo código de validação e transformação.
- Reexportar `REPO_ROOT`, `load_catalog`, `transform`, `validate_catalog` e `validate_model`
  para consumo em `app/services/scenes.py`, `publish_scene.py` e `seed_mini_shopping.py`.
"""
import sys
from pathlib import Path

# Sobe 3 níveis a partir de services/api/app/scene_contract.py para alcançar a raiz do monorepo.
REPO_ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO_ROOT / "packages/scene-contract"))
from scene_contract import load_catalog, transform, validate_catalog, validate_model

__all__ = ["REPO_ROOT", "load_catalog", "transform", "validate_catalog", "validate_model"]
