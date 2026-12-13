"use client";

import { useEffect, useState } from "react";
import { FALLBACK_PHOTO, averageBrighterRgb, fadedTypeColors, type Rgb } from "@/lib/readable-ink";

function sampleAverage(src: string): Promise<Rgb | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 16;
      canvas.height = 16;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.drawImage(image, 0, 0, 16, 16);
      const data = ctx.getImageData(0, 0, 16, 16).data;
      const pixels: Rgb[] = [];
      for (let i = 0; i < data.length; i += 4) {
        pixels.push({ r: data[i], g: data[i + 1], b: data[i + 2] });
      }
      resolve(averageBrighterRgb(pixels));
    };
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

export function useFadedType(theme: { bg: string; ink: string; muted: string }, src: string | null) {
  const [photo, setPhoto] = useState<Rgb | null>(src ? FALLBACK_PHOTO : null);

  useEffect(() => {
    if (!src) {
      setPhoto(null);
      return;
    }
    setPhoto(FALLBACK_PHOTO);
    let live = true;
    void sampleAverage(src).then((average) => {
      if (live) setPhoto(average ?? FALLBACK_PHOTO);
    });
    return () => {
      live = false;
    };
  }, [src]);

  return fadedTypeColors(theme, photo);
}
