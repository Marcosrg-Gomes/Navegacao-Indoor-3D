/**
 * @file src/components/QrCodeViewer.tsx
 * @description Gerador e visualizador offline de QR Codes em `<canvas>` para nós do mapa.
 *
 * Responsabilidades:
 * - Constrói a URL pública do visitante com query `?qr=<token>`, priorizando `VITE_PUBLIC_APP_URL`
 *   e usando a porta `8000` como fallback quando executado no Vite dev server (`5173`).
 * - Renderiza o código QR via biblioteca `qrcode` no canvas e exporta `dataUrl` PNG para download.
 * - Disponibiliza ações opcionais de download da imagem PNG e cópia do token para a área de transferência.
 *
 * Rotas/Abas: Utilizado pela página `QRCodes.tsx` (`/qr`).
 * Chamadas de API: Nenhuma (geração totalmente client-side/offline).
 */
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";

/** Propriedades aceitas pelo componente `QrCodeViewer`. */
type QrCodeViewerProps = {
  /** Token único do QR Code cadastrado no banco (codificado no parâmetro `?qr=`). */
  token: string;
  /** Tamanho do canvas quadrado em pixels (padrão `200`). */
  size?: number;
  /** Nome amigável do nó vinculado exibido abaixo do código. */
  nodeName?: string;
  /** Subtítulo secundário (ex.: ID do nó e status ativo/inativo). */
  subLabel?: string;
  /** Exibe ou oculta os botões de Baixar PNG e Copiar token (padrão `true`). */
  showActions?: boolean;
};

/**
 * Renderiza um QR Code em `<canvas>` apontando para o app do visitante com botões de download/cópia.
 */
export function QrCodeViewer({
  token,
  size = 200,
  nodeName,
  subLabel,
  showActions = true,
}: QrCodeViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dataUrl, setDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canvasRef.current || !token) return;

    // Resolve a URL base do visitante: variável explícita, backend local (dev 5173 -> 8000) ou origem atual
    const base = import.meta.env.VITE_PUBLIC_APP_URL || (window.location.port === "5173" ? `${window.location.protocol}//${window.location.hostname}:8000` : window.location.origin);
    const publicUrl = new URL(base);
    publicUrl.searchParams.set("qr", token);
    const payload = publicUrl.toString();

    QRCode.toCanvas(
      canvasRef.current,
      payload,
      {
        width: size,
        margin: 2,
        color: {
          dark: "#000000",
          light: "#ffffff",
        },
      },
      (err) => {
        setError(err ? "Não foi possível gerar o QR Code." : null);
        // Converte o canvas desenhado em Data URL PNG para habilitar download imediato
        if (!err && canvasRef.current) {
          setDataUrl(canvasRef.current.toDataURL("image/png"));
        }
      }
    );
  }, [token, size]);

  /** Dispara o download do arquivo PNG gerado a partir do `<canvas>`. */
  function handleDownload() {
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `qrcode-${token}.png`;
    a.click();
  }

  /** Copia o token textual do QR Code para a área de transferência (requer contexto seguro HTTPS/localhost). */
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Selecione o token abaixo e copie. Cópia automática requer HTTPS.");
    }
  }

  return (
    <div className="qr-viewer">
      {error && <p role="alert">{error}</p>}
      <div className="qr-canvas-wrap">
        <canvas ref={canvasRef} />
      </div>
      <div className="qr-info">
        <code className="qr-token">{token}</code>
        {nodeName && <p className="qr-node-name">{nodeName}</p>}
        {subLabel && <p className="qr-sublabel muted">{subLabel}</p>}
      </div>
      {showActions && (
        <div className="qr-actions no-print">
          <button type="button" onClick={handleDownload} title="Baixar imagem PNG">
            💾 Baixar
          </button>
          <button type="button" onClick={handleCopy} title="Copiar token">
            {copied ? "✓ Copiado" : "📋 Copiar"}
          </button>
        </div>
      )}
    </div>
  );
}

export default QrCodeViewer;
