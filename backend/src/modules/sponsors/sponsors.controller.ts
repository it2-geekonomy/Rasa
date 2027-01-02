import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { CreateSponsorDto, ListSponsorsQueryDto, UpdateSponsorDto } from './dto/sponsor.dto';
import { SponsorsService } from './sponsors.service';

@ApiTags('Sponsors')
@ApiBearerAuth()
@Controller('sponsors')
export class SponsorsController {
  constructor(private readonly sponsorsService: SponsorsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a sponsor' })
  create(@Body() dto: CreateSponsorDto) {
    return this.sponsorsService.create(dto);
  }

  @Public()
  @Get('public')
  @ApiOperation({ summary: 'List active sponsors for the public website' })
  findAllPublic() {
    return this.sponsorsService.findAllPublic();
  }

  @Get()
  @ApiOperation({ summary: 'List sponsors for admin' })
  findAll(@Query() query: ListSponsorsQueryDto) {
    return this.sponsorsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a sponsor by ID' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.sponsorsService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a sponsor' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateSponsorDto) {
    return this.sponsorsService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a sponsor' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.sponsorsService.remove(id);
  }
}
