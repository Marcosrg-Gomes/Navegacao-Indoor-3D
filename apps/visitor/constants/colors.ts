/**
 * Paleta de cores - Navegação Indoor 3D
 * Identidade visual profissional, moderna e consistente, compartilhada entre
 * telas nativas (Android/iOS), versão web e renderização de mapas 2D/3D.
 *
 * Cores baseadas em tons de verde escuro (sobreposição ao mapa),
 * laranja dourado (destaques e ações principais), e tons neutros
 * suaves para superfícies e textos, preservando contraste WCAG nas rotas e badges.
 */
export const colors = {
  // Cores primárias
  primary: "#14332e",      // Verde escuro profundo - identidade principal
  primaryDark: "#0f2a26",  // Verde ainda mais escuro para contraste
  primarySoft: "#e8f3ee",  // Verde muito claro para fundos suaves
  primaryLighter: "#d4e8e0", // Verde claro para estados ativos suaves

  // Acentos (mantém aliases sun/sunSoft para compatibilidade com código existente)
  accent: "#e8a54b",       // Laranja dourado - ações principais
  accentDark: "#c88338",   // Laranja mais escuro para estados ativos
  accentSoft: "#fdf0d9",   // Laranja muito claro para fundos suaves
  sun: "#e8a54b",          // Alias para accent (compatibilidade)
  sunSoft: "#fdf0d9",      // Alias para accentSoft (compatibilidade)

  // Superfícies
  bg: "#f7f5ef",           // Fundo principal (cinza quente muito claro)
  surface: "#ffffff",      // Branco puro para cards e painéis
  surfaceElevated: "#f4f1ea", // Cinza quente para elevações leves
  surfaceHover: "#efe9e0", // Cinza quente para estados hover

  // Textos
  text: "#22332d",         // Verde escuro quase preto para texto principal
  textMuted: "#5e736e",    // Verde cinza para texto secundário
  textLight: "#8da7a2",    // Cinza verde claro para texto secundário suave
  textOnPrimary: "#ffffff", // Branco sobre cores escuras

  // Bordas
  border: "#c9d7d0",       // Verde cinza claro para bordas suaves
  borderLight: "#e2eae8",  // Cinza muito claro para bordas sutis
  borderFocus: "#14332e",  // Verde escuro para bordas de foco

  // Estados semânticos
  success: "#205f3d",      // Verde escuro para sucesso
  successSoft: "#e3f2e5",  // Verde muito claro para fundo de sucesso
  warning: "#805600",      // Laranja escuro para aviso
  warningSoft: "#fff1cf",  // Laranja muito claro para fundo de aviso
  danger: "#a3332c",       // Vermelho escuro para erro/perigo
  dangerSoft: "#fbece8",   // Vermelho muito claro para fundo de erro

  // Semânticos específicos do app
  // Rota em azul de alto contraste: distinta do verde da marca e do mapa (5,6:1 sobre branco).
  route: "#1f5fc9",        // Linha da rota
  routeCasing: "#ffffff",  // Contorno da linha da rota
  routeSoft: "#e4ecfa",    // Fundo suave de rota
  routePassed: "#9fb3c8",  // Trecho já percorrido
  origin: "#1d7a4c",       // Origem (texto branco ≥ 5:1)
  originSoft: "#dff3e8",   // Origem suave
  destination: "#b93a2e",  // Destino (texto branco ≥ 5:1)
  destinationSoft: "#fbe3df", // Destino suave
  accessible: "#5b3cc4",   // Acesso entre pisos / acessibilidade
  accessibleSoft: "#eee9fb", // Acessibilidade suave

  // Sombras (usadas em CSS customizado via style)
  shadowLight: "0 1px 3px rgba(0, 0, 0, 0.08)",
  shadowMedium: "0 4px 12px rgba(0, 0, 0, 0.10)",
  shadowHeavy: "0 12px 40px rgba(0, 0, 0, 0.15)",
};
