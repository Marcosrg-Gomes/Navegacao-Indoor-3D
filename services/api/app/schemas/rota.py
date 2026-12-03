"""Contratos Pydantic da requisição e resposta do cálculo de rota.

Separar estes modelos do motor torna explícito que o cliente envia intenção e o
servidor devolve caminho e instruções calculados no grafo vigente.
"""
from pydantic import BaseModel, Field, model_validator
from typing import List, Optional

class RotaRequest(BaseModel):
    """Entrada de rota com origem, destino e preferência opcional de acessibilidade."""
    origem_no_id: int = Field(gt=0)
    destino_no_id: int = Field(gt=0)
    acessivel: bool = False
    confirmar_indisponivel: bool = False

    @model_validator(mode='after')
    def validar_origem_destino(self) -> 'RotaRequest':
        """Impede rota degenerada antes de o motor consultar o grafo."""
        if self.origem_no_id == self.destino_no_id:
            raise ValueError("O nó de origem não pode ser igual ao nó de destino.")
        return self

class NoRota(BaseModel):
    """Nó serializado no percurso, com coordenada suficiente para desenhá-lo."""
    id: int
    coord_x: float
    coord_y: float
    tipo: str
    nome: Optional[str] = None
    piso_id: int

class InstrucaoRota(BaseModel):
    """Forma simples de instrução textual associável a um nó."""
    texto: str
    no_id: Optional[int] = None

class EtapaRota(BaseModel):
    """Trecho semântico para o guia de navegação e para leitores de tela."""
    texto: str
    tipo: str
    no_origem_id: int
    no_destino_id: int
    piso_origem_id: int
    piso_destino_id: int
    distancia_metros: float = 0
    # Peso usado pelo motor de rotas, sem arredondamento para apresentação.
    distancia_exata_metros: float = Field(default=0, ge=0, allow_inf_nan=False)
    referencia: Optional[str] = None
    referencia_no_id: Optional[int] = None

class ResumoRota(BaseModel):
    """Indicadores agregados para apresentação, não substitutos das etapas."""
    metros_corredor: float
    elevadores: int
    escadas: int
    minutos_estimados: int

class RotaResponse(BaseModel):
    """Resposta de sucesso do motor, identificada também pela revisão da navegação."""
    sucesso: bool
    nos: List[NoRota]
    distancia_total_metros: float
    instrucoes: List[str]
    etapas: List[EtapaRota] = Field(default_factory=list)
    resumo: Optional[ResumoRota] = None
    revisao: str

class RotaErro(BaseModel):
    """Formato previsível de erro de domínio quando não há rota possível."""
    sucesso: bool = False
    mensagem: str
