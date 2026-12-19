import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { resizeForDisplay } from '../../common/image-process';

@Injectable()
export class MediaService {
  private readonly cache = new Map<string, Buffer>();
  private readonly maxCacheEntries = 72;

  constructor(private readonly config: ConfigService) {}

  allowedCdnUrl(url: string): boolean {
    const base = (this.config.get<string>('r2.publicUrl') ?? '').replace(/\/+$/, '');
    if (!base) return false;
    return url === base || url.startsWith(`${base}/`);
  }

  async displayWebp(url: string, width: number): Promise<Buffer> {
    const w = Math.min(960, Math.max(96, Math.round(width || 440)));
    const key = `${w}\0${url}`;
    const cached = this.cache.get(key);
    if (cached) return cached;

    const res = await fetch(url);
    if (!res.ok) {
      throw new NotFoundException('Image not found');
    }
    const input = Buffer.from(await res.arrayBuffer());
    const out = await resizeForDisplay(input, w);

    if (this.cache.size >= this.maxCacheEntries) {
      const oldest = this.cache.keys().next().value;
      if (oldest) this.cache.delete(oldest);
    }
    this.cache.set(key, out);

    return out;
  }
}