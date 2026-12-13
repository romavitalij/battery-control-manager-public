// Зображення з папки public/brand/, яке може бути відсутнім.
// Якщо файлу немає (дилер не додав свій логотип чи іконку), елемент просто
// ховається, а решта бланка лишається робочою. Звичайний <img> (а не next/image)
// потрібен свідомо: html2canvas-pro зображення з оптимізатора next/image знімає
// порожніми або із запізненням.
/* eslint-disable @next/next/no-img-element */
import type { CSSProperties } from "react";

interface Props {
  src: string;
  alt?: string;
  width?: number | string;
  height?: number | string;
  style?: CSSProperties;
}

export default function BrandImage({ src, alt = "", width, height, style }: Props) {
  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      style={style}
      onError={(e) => {
        e.currentTarget.style.display = "none";
      }}
    />
  );
}
