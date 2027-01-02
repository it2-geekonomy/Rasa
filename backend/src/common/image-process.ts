import sharp from 'sharp';

/** Store/display-friendly WebP — max edge 1920px. */
export async function normalizeUploadBuffer(input: Buffer): Promise<Buffer> {
  return sharp(input)
    .rotate()
    .resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82, effort: 4 })
    .toBuffer();
}

export async function resizeForDisplay(input: Buffer, width: number): Promise<Buffer> {
  const w = Math.min(960, Math.max(96, Math.round(width)));
  return sharp(input)
    .rotate()
    .resize({ width: w, withoutEnlargement: true })
    .webp({ quality: 76, effort: 3 })
    .toBuffer();
}