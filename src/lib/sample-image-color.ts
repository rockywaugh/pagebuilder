import sharp from "sharp";
import { averageBrighterRgb, type Rgb } from "./readable-ink";

export async function sampleAverageRgb(bytes: Buffer): Promise<Rgb | null> {
  try {
    const { data, info } = await sharp(bytes)
      .resize(16, 16, { fit: "cover" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const pixels: Rgb[] = [];
    for (let i = 0; i < data.length; i += 3) {
      pixels.push({ r: data[i], g: data[i + 1], b: data[i + 2] });
    }
    return averageBrighterRgb(pixels);
  } catch {
    return null;
  }
}
