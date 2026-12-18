// hooks/use-logo.ts

export const LOGOS = {
  full: "/logo.webp",
  noBg: "/logo-no-bg.webp", // icon only, no text
} as const;

export type LogoVariant = keyof typeof LOGOS;

export function useLogo(variant: LogoVariant = "full") {
  return {
    src: LOGOS[variant],
    alt: "Perfect Joint Drywall",
    full: LOGOS.full,
    noBg: LOGOS.noBg,
  };
}