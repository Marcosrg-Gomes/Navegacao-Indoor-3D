/**
 * @file proxy.cjs
 * @description Proxy HTTP reverso simples em Node.js usado em ambientes locais de teste/auditoria.
 *
 * Responsabilidades:
 * - Escuta em `http://127.0.0.1:8081` e encaminha integralmente método, caminho, cabeçalhos e corpo
 *   das requisições para `http://localhost:8766`.
 * - Retorna HTTP 502 caso o servidor de destino esteja indisponível.
 *
 * Rotas/Abas: N/A (utilitário auxiliar de rede local).
 * Chamadas de API: Encaminha todas as requisições recebidas de forma transparente.
 */
const http = require('http');

/** Instância do servidor HTTP proxy que repassa requisições para a porta 8766. */
const proxy = http.createServer((req, res) => {
  const options = {
    hostname: 'localhost',
    port: 8766,
    path: req.url,
    method: req.method,
    headers: req.headers,
  };
  // Abre a requisição espelho para o servidor alvo e faz streaming da resposta
  const proxyReq = http.request(options, proxyRes => {
    res.writeHead(proxyRes.statusCode, proxyRes.headers);
    proxyRes.pipe(res);
  });
  // Trata falha de conexão com o destino devolvendo Bad Gateway (502)
  proxyReq.on('error', e => {
    res.writeHead(502, { 'Content-Type': 'text/plain' });
    res.end('Proxy error: ' + e.message);
  });
  req.pipe(proxyReq);
});

proxy.listen(8081, '127.0.0.1', () => {
  console.log('Proxy listening on http://127.0.0.1:8081 -> localhost:8766');
});
