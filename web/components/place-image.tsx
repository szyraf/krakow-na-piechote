import Image from "next/image";
import type { Photo } from "@contract";
import { BASE_PATH } from "@/lib/base-path";
import { cn } from "@/lib/utils";

/**
 * Photo of a place, cropped to whatever box `className` gives it.
 * `sizes` tells the browser how wide the image is on screen, so phones download a small file.
 * `hero` marks the one main image of a page: it is loaded first.
 */
export function PlaceImage({
  photo,
  alt,
  sizes,
  hero = false,
  className,
}: {
  photo: Photo | null;
  alt: string;
  sizes: string;
  hero?: boolean;
  className?: string;
}) {
  if (!photo) return <div aria-hidden="true" className={cn("bg-secondary", className)} />;
  // Places imported by the administrator keep a remote Wikimedia address and are shown as they are.
  if (!photo.src.startsWith("/")) {
    return (
      <img
        src={photo.src}
        alt={alt}
        width={photo.width}
        height={photo.height}
        loading={hero ? "eager" : "lazy"}
        fetchPriority={hero ? "high" : "auto"}
        className={cn("object-cover", className)}
      />
    );
  }
  return (
    <Image
      // next/image does not add the base path to a file from /public by itself.
      src={`${BASE_PATH}${photo.src}`}
      alt={alt}
      width={photo.width}
      height={photo.height}
      sizes={sizes}
      preload={hero}
      className={cn("object-cover", className)}
    />
  );
}
