/**
 * @file AppText.tsx
 * @description Wrappers tipográficos compartilhados (Web e Native) sobre `Text` e `TextInput` do React Native.
 *
 * Centraliza a aplicação da família tipográfica `IBM Plex Sans` com mapeamento correto de pesos
 * em Android/iOS via `nativeFontStyle`, evitando que `fontWeight` numérico ignore a fonte customizada
 * em builds nativos e mantendo a API idêntica à do React Native.
 */
import { forwardRef } from "react";
import { Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps } from "react-native";
import { nativeFontStyle } from "@/constants/typography";

/**
 * Text/TextInput do app: mesmos props do React Native, com IBM Plex Sans no
 * peso correto em Android/iOS (ver constants/typography.ts).
 */
export const Text = forwardRef<RNText, TextProps>(function AppText({ style, ...props }, ref) {
  return <RNText ref={ref} {...props} style={nativeFontStyle(style)} />;
});
/** Alias de tipo para manter compatibilidade com `React.ComponentRef<typeof Text>`. */
export type Text = RNText;

/**
 * Campo de entrada textual padrão do aplicativo com suporte à fonte `IBM Plex Sans`.
 * Encaminha `ref` e todas as props de `TextInputProps` após normalizar o estilo tipográfico.
 */
export const TextInput = forwardRef<RNTextInput, TextInputProps>(function AppTextInput({ style, ...props }, ref) {
  return <RNTextInput ref={ref} {...props} style={nativeFontStyle(style)} />;
});
/** Alias de tipo para manter compatibilidade com `React.ComponentRef<typeof TextInput>`. */
export type TextInput = RNTextInput;
