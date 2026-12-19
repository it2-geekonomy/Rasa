import { randomUUID } from 'crypto';
import { extname } from 'path';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { normalizeUploadBuffer } from '../../common/image-process';

const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
};

const ALLOWED_FOLDERS = new Set(['events', 'artists', 'sponsors', 'team', 'general']);

@Injectable()
export class UploadsService {
  constructor(private readonly config: ConfigService) {}

  async uploadImage(file: Express.Multer.File | undefined, folder = 'general') {
    if (!file) {
      throw new BadRequestException('Image file is required');
    }

    const mime = file.mimetype?.toLowerCase();
    const fallbackExt = ALLOWED_MIME_EXT[mime];
    if (!fallbackExt) {
      throw new BadRequestException(
        'Unsupported image type. Use JPEG, PNG, WebP, GIF, or AVIF.',
      );
    }

    const accessKeyId = this.config.get<string>('r2.accessKeyId') ?? '';
    const secretAccessKey = this.config.get<string>('r2.secretAccessKey') ?? '';
    const bucketName = this.config.get<string>('r2.bucketName') ?? '';
    const endpoint = this.config.get<string>('r2.endpoint') ?? '';
    const publicUrl = this.config.get<string>('r2.publicUrl') ?? '';
    const region = this.config.get<string>('r2.region') ?? 'auto';

    if (!accessKeyId || !secretAccessKey || !bucketName || !endpoint || !publicUrl) {
      throw new ServiceUnavailableException('Cloudflare R2 storage is not configured');
    }

    const safeFolder = ALLOWED_FOLDERS.has(folder) ? folder : 'general';
    const rawExt = extname(file.originalname || '').toLowerCase();
    const ext = rawExt && /^\.[a-z0-9]{1,8}$/.test(rawExt) ? rawExt : fallbackExt;
    const baseName = (file.originalname || 'image')
      .replace(/\.[^.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'image';

    let body: Buffer;
    let contentType = mime;
    try {
      body = await normalizeUploadBuffer(file.buffer);
      contentType = 'image/webp';
    } catch {
      body = file.buffer;
    }

    const uploadExt = contentType === 'image/webp' ? '.webp' : ext;
    const key = `rasa/${safeFolder}/${randomUUID()}-${baseName}${uploadExt}`;

    const client = new S3Client({
      region,
      endpoint,
      credentials: { accessKeyId, secretAccessKey },
    });

    await client.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );

    return {
      key,
      url: `${publicUrl}/${key}`,
      contentType,
      size: body.length,
    };
  }

  /** Public object upload (e.g. WhatsApp ticket PDFs via link header). */
  async uploadPublicBuffer(options: {
    buffer: Buffer;
    contentType: string;
    folder: string;
    filename: string;
  }): Promise<{ key: string; url: string }> {
    const accessKeyId = this.config.get<string>('r2.accessKeyId') ?? '';
    const secretAccessKey = this.config.get<string>('r2.secretAccessKey') ?? '';
    const bucketName = this.config.get<string>('r2.bucketName') ?? '';
    const endpoint = this.config.get<string>('r2.endpoint') ?? '';
    const publicUrl = this.config.get<string>('r2.publicUrl') ?? '';
    const region = this.config.get<string>('r2.region') ?? 'auto';

    if (!accessKeyId || !secretAccessKey || !bucketName || !endpoint || !publicUrl) {
      throw new ServiceUnavailableException('Cloudflare R2 storage is not configured');
    }

    const safeFolder = options.folder
      .toLowerCase()
      .replace(/[^a-z0-9/_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'general';
    const safeName = options.filename
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'file.bin';
    const key = `rasa/${safeFolder}/${randomUUID()}-${safeName}`;

    const client = new S3Client({
      region,
      endpoint,
      credentials: { accessKeyId, secretAccessKey },
    });

    await client.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        Body: options.buffer,
        ContentType: options.contentType,
        CacheControl: 'public, max-age=86400',
      }),
    );

    return { key, url: `${publicUrl}/${key}` };
  }
}
