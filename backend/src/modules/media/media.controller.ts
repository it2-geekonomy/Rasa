import {
  BadRequestException,
  Controller,
  Get,
  Header,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { MediaService } from './media.service';

@ApiTags('media')
@Controller('media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Public()
  @Get('display')
  @Header('Cache-Control', 'public, max-age=31536000, immutable')
  @ApiOperation({
    summary: 'Resize a CDN image for on-site display (WebP, width-capped)',
  })
  async display(
    @Query('url') url: string | undefined,
    @Query('w') w: string | undefined,
  ): Promise<StreamableFile> {
    const raw = url?.trim();
    if (!raw) {
      throw new BadRequestException('url is required');
    }
    let decoded: string;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      throw new BadRequestException('Invalid url');
    }
    if (!/^https?:\/\//i.test(decoded) || !this.media.allowedCdnUrl(decoded)) {
      throw new BadRequestException('url is not allowed');
    }

    const width = w ? Number.parseInt(w, 10) : 440;
    const { buffer, contentType } = await this.media.displayImage(
      decoded,
      Number.isFinite(width) ? width : 440,
    );

    return new StreamableFile(buffer, {
      type: contentType,
      disposition: 'inline',
    });
  }
}