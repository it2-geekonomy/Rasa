import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { resizeForDisplay } from '../../common/image-process';

export type DisplayImageResult = {
  buffer: Buffer;
  contentType: string;
};

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);
  private readonly cache = new Map<string, DisplayImageResult>();
  private readonly maxCacheEntries = 72;

  constructor(private readonly config: ConfigService) {}

  allowedCdnUrl(url: string): boolean {
    const base = (this.config.get<string>('r2.publicUrl') ?? '').replace(/\/+$/, '');
    if (base && (url === base || url.startsWith(`${base}/`))) {
      return true;
    }
    try {
      const { protocol, hostname } = new URL(url);
      return protocol === 'https:' && hostname.endsWith('.r2.dev');
    } catch {
      return false;
    }
  }

  async displayImage(url: string, width: number): Promise<DisplayImageResult> {
    const w = Math.min(960, Math.max(96, Math.round(width || 440)));
    const key = `${w}\0${url}`;
    const cached = this.cache.get(key);
    if (cached) return cached;

    const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) {
      throw new NotFoundException('Image not found');
    }

    const input = Buffer.from(await res.arrayBuffer());
    const sourceType = (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();

    let result: DisplayImageResult;
    try {
      const buffer = await resizeForDisplay(input, w);
      result = { buffer, contentType: 'image/webp' };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'resize failed';
      this.logger.warn(`Sharp resize failed, serving original (${message})`);
      result = { buffer: input, contentType: sourceType || 'application/octet-stream' };
    }

    if (this.cache.size >= this.maxCacheEntries) {
      const oldest = this.cache.keys().next().value;
      if (oldest) this.cache.delete(oldest);
    }
    this.cache.set(key, result);

    return result;
  }
}