/**
 * Script de pré-build web (`npm run build:web`).
 *
 * Copia os decodificadores Draco (`.js` e `.wasm`) da dependência `three` para
 * `services/api/app/static/models/draco`, permitindo que a API sirva localmente
 * os arquivos necessários para descomprimir modelos `.glb` no navegador sem
 * depender de CDNs externos.
 */
const fs = require('node:fs');
const path = require('node:path');
const source = path.join(path.resolve(path.dirname(require.resolve('three')), '..'), 'examples/jsm/libs/draco/gltf');
const destination = path.resolve(__dirname, '../../..', 'services/api/app/static/models/draco');
fs.mkdirSync(destination, { recursive: true });
for (const filename of ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js']) {
  fs.copyFileSync(path.join(source, filename), path.join(destination, filename));
}
