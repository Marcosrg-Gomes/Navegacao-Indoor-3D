import React, { useEffect, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { getAssetUrl } from "@/services/api";
import { colors } from "@/constants/colors";
import { monoFamily } from "@/constants/typography";
import { WayfindingIcon } from "./WayfindingIcon";

/**
 * Mapeamento das 22 lojas do shopping para os arquivos físicos reais
 * salvos em services/api/app/static/plantas/.
 */
const STORE_LOGOS_BY_CODE: Record<string, string> = {
  e01: "/static/plantas/adidas.jpg",
  e02: "/static/plantas/arezzo.jpg",
  e03: "/static/plantas/calvin_k.png",
  e04: "/static/plantas/natura.jpg",
  e05: "/static/plantas/centauro.jpg",
  e06: "/static/plantas/chilli.jpg",
  d01: "/static/plantas/C&A.png",
  d02: "/static/plantas/anacapri.png",
  d03: "/static/plantas/mahogamy.png",
  d04: "/static/plantas/casa_das_a.png",
  d05: "/static/plantas/realme.jpg",
  d06: "/static/plantas/sestini.png",
  me01: "/static/plantas/bk.png",
  me02: "/static/plantas/cacau_show.png",
  me03: "/static/plantas/bacio.png",
  me04: "/static/plantas/smart.png",
  me05: "/static/plantas/youcom.png",
  md01: "/static/plantas/amor_aos_p.jpg",
  md02: "/static/plantas/american_c.png",
  md03: "/static/plantas/santa.png",
  md04: "/static/plantas/artwalk.png",
  md05: "/static/plantas/carters.jpg",
};

const STORE_LOGOS_BY_NAME: Record<string, string> = {
  adidas: "/static/plantas/adidas.jpg",
  arezzo: "/static/plantas/arezzo.jpg",
  "calvin klein": "/static/plantas/calvin_k.png",
  natura: "/static/plantas/natura.jpg",
  centauro: "/static/plantas/centauro.jpg",
  "chilli beans": "/static/plantas/chilli.jpg",
  "c&a": "/static/plantas/C&A.png",
  anacapri: "/static/plantas/anacapri.png",
  mahogany: "/static/plantas/mahogamy.png",
  "casa das aliancas": "/static/plantas/casa_das_a.png",
  "casa das alianças": "/static/plantas/casa_das_a.png",
  realme: "/static/plantas/realme.jpg",
  sestini: "/static/plantas/sestini.png",
  "burger king": "/static/plantas/bk.png",
  "cacau show": "/static/plantas/cacau_show.png",
  "bacio di latte": "/static/plantas/bacio.png",
  "smart fit": "/static/plantas/smart.png",
  youcom: "/static/plantas/youcom.png",
  "amor aos pedacos": "/static/plantas/amor_aos_p.jpg",
  "amor aos pedaços": "/static/plantas/amor_aos_p.jpg",
  "american cookies": "/static/plantas/american_c.png",
  "santa lolla": "/static/plantas/santa.png",
  artwalk: "/static/plantas/artwalk.png",
  "carters": "/static/plantas/carters.jpg",
  "carter's": "/static/plantas/carters.jpg",
};

function resolveStoreLogo(logo?: string | null, code?: string, name?: string, type?: string): string | undefined {
  if (logo && logo.trim()) {
    return getAssetUrl(logo);
  }

  const cleanName = (name || "").trim().toLowerCase();
  const cleanCode = (code || "").trim().toLowerCase();

  // Mapeamento de banheiros por gênero
  const isBathroom = type === "banheiro" || cleanName.includes("banheiro") || cleanCode.includes("banheiro") || cleanCode.startsWith("wc");
  if (isBathroom) {
    if (cleanName.includes("fem") || cleanCode.includes("fem") || cleanName.includes("mulher")) {
      return getAssetUrl("/static/plantas/ban_f.png");
    }
    if (cleanName.includes("masc") || cleanCode.includes("masc") || cleanName.includes("homem")) {
      return getAssetUrl("/static/plantas/ban_m.png");
    }
    // Banheiro genérico: retorna undefined para renderizar ícone "WC"
    return undefined;
  }

  if (cleanCode && STORE_LOGOS_BY_CODE[cleanCode]) {
    return getAssetUrl(STORE_LOGOS_BY_CODE[cleanCode]);
  }

  if (cleanName && STORE_LOGOS_BY_NAME[cleanName]) {
    return getAssetUrl(STORE_LOGOS_BY_NAME[cleanName]);
  }

  // Tenta pelo código minúsculo diretamente como arquivo png
  if (cleanCode && !cleanCode.includes(" ") && !cleanCode.includes("_")) {
    return getAssetUrl(`/static/plantas/${cleanCode}.png`);
  }

  return undefined;
}

function getStoreFallbackSign(name: string, code?: string): string {
  const cleanCode = (code || "").trim();
  if (cleanCode && cleanCode.length <= 3 && !cleanCode.includes(" ") && !cleanCode.includes("_")) {
    return cleanCode.toUpperCase();
  }

  const cleanName = (name || "").trim().replace(/[^\p{L}\p{N}\s]/gu, "");
  const words = cleanName.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const first = words[0][0] || "";
    const second = words[1][0] || "";
    if (first && second) {
      return (first + second).toUpperCase();
    }
  }

  if (words.length === 1 && words[0].length >= 2) {
    return words[0].slice(0, 2).toUpperCase();
  }

  if (words.length === 1 && words[0].length === 1) {
    return words[0].toUpperCase();
  }

  return cleanCode.slice(0, 2).toUpperCase() || "✦";
}

/**
 * Badge de identificação visual da loja ou serviço.
 * - Prioridade A.1: Usa getAssetUrl(...) para montar a URL completa da imagem.
 * - Prioridade A.2: Se logo_url for null/vazio, resolve pelo código/nome da loja ou mostra iniciais (ex: "AD" para Adidas).
 * - Prioridade A.3: Se imagem falhar ao carregar (onError), mostra fallback consistente.
 * - Prioridade A.4: Tamanho fixo (52x52), cantos arredondados e fundo contrastante.
 */
export function PlaceIdentity({
  name,
  logo,
  code,
  type = "loja",
  size = 52,
}: {
  name: string;
  code?: string;
  logo?: string | null;
  type?: string;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const resolvedUri = resolveStoreLogo(logo, code, name, type);

  useEffect(() => {
    setFailed(false);
  }, [logo, code, name, type]);

  const isSpecial = ["elevador", "banheiro", "entrada", "saida"].includes(type);
  const fallbackSign = getStoreFallbackSign(name, code);
  const outerRadius = Math.max(10, Math.round(size * 0.22));
  const innerRadius = Math.max(8, Math.round(size * 0.16));

  return (
    <View
      style={[
        styles.sign,
        {
          width: size,
          height: size,
          minWidth: size,
          maxWidth: size,
          minHeight: size,
          maxHeight: size,
          borderRadius: outerRadius,
        },
      ]}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {resolvedUri && !failed ? (
        <Image
          source={{ uri: resolvedUri }}
          style={{
            width: size - 8,
            height: size - 8,
            borderRadius: innerRadius,
          }}
          resizeMode="contain"
          onError={() => setFailed(true)}
          accessible={false}
        />
      ) : type === "banheiro" ? (
        <Text
          style={[
            styles.initial,
            {
              fontSize: Math.round(size * 0.34),
            },
          ]}
        >
          WC
        </Text>
      ) : isSpecial ? (
        <WayfindingIcon
          name={
            type === "entrada" || type === "saida"
              ? "arrow"
              : type === "elevador"
              ? "lift"
              : "service"
          }
          size={Math.round(size * 0.48)}
          color={colors.primary}
          strokeWidth={2.2}
        />
      ) : (
        <Text
          style={[
            styles.initial,
            {
              fontSize: fallbackSign.length > 2 ? Math.round(size * 0.28) : Math.round(size * 0.34),
            },
          ]}
          numberOfLines={1}
        >
          {fallbackSign}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sign: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: colors.borderLight,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    overflow: "hidden",
  },
  initial: {
    color: colors.primaryDark,
    fontFamily: monoFamily,
    fontWeight: "800",
    letterSpacing: 0.8,
    textAlign: "center",
  },
});
