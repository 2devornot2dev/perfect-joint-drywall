// components/misc/logo.tsx
import Image from "next/image";
import { useLogo, type LogoVariant } from "@/hooks/use-logo";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: { box: "size-10", px: "40px" },
  md: { box: "size-14", px: "56px" },
  lg: { box: "size-20", px: "80px" },
} as const;

type LogoProps = {
  variant?: LogoVariant;
  size?: keyof typeof SIZES;
  circular?: boolean;
  priority?: boolean;
  className?: string;
};

export function Logo({
  variant = "full",
  size = "md",
  circular = false,
  priority = false,
  className,
}: LogoProps) {
  const logo = useLogo(variant);
  const { box, px } = SIZES[size];

  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden",
        box,
        circular && "rounded-full border bg-background shadow-xs",
        className,
      )}
    >
      <Image
        src={logo.src}
        alt={logo.alt}
        fill
        priority={priority}
        sizes={px}
        className={variant === "noBg" ? "object-contain p-1.5" : "object-cover"}
      />
    </div>
  );
}