/**
 * Configuração do Babel para o app Expo do visitante (`apps/visitor`).
 * Utiliza `babel-preset-expo` com cache habilitado para acelerar builds
 * nativos (Android/iOS) e exportação web.
 */
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
  };
};
