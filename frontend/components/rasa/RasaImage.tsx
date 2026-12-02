import Image from "next/image";
import { IMG } from "@/lib/rasa/img-map";

type Props = {
  img: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  width?: number;
  height?: number;
  priority?: boolean;
  fill?: boolean;
  sizes?: string;
  quality?: number;
  loading?: "lazy" | "eager";
};

export function RasaImage({
  img,
  alt,
  className = "",
  style,
  width = 1200,
  height = 800,
  priority,
  fill = false,
  sizes,
  quality,
  loading,
}: Props) {
  const src = IMG[img as keyof typeof IMG];
  if (!src) return null;

  const isLogo =
    img === "logo-color" ||
    img === "logo-white" ||
    img.endsWith("-logo") ||
    img.includes("logo");

  const sharedPriority = priority
    ? ({ priority: true, fetchPriority: "high" as const, placeholder: "empty" as const })
    : loading === "eager"
      ? { loading: "eager" as const, fetchPriority: "low" as const }
      : { loading: "lazy" as const };
  const q = quality ?? (isLogo ? 78 : 74);

  if (fill) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        quality={q}
        className={`object-cover ${className}`}
        style={style}
        sizes={sizes ?? "(max-width: 640px) 45vw, 320px"}
        {...sharedPriority}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      quality={q}
      className={
        isLogo
          ? `block h-auto w-auto max-w-full bg-transparent object-contain ${className}`
          : `block w-full rounded-rasa bg-plum-d object-cover ${className}`
      }
      style={style}
      sizes={
        isLogo
          ? sizes ?? "(max-width: 768px) 160px, 280px"
          : sizes ?? "(max-width: 860px) 100vw, 600px"
      }
      {...sharedPriority}
    />
  );
}