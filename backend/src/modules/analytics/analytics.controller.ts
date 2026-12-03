import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';

@ApiTags('admin-analytics')
@ApiBearerAuth()
@Controller('admin/analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('ga4')
  @ApiOperation({ summary: 'Fetch Google Analytics 4 traffic report for admin dashboard' })
  @ApiQuery({ name: 'range', required: false, enum: ['today', '7d', '28d', '90d'] })
  @ApiQuery({ name: 'refresh', required: false, type: String })
  getGa4Report(@Query('range') range?: string, @Query('refresh') refresh?: string) {
    return this.analytics.getGa4Report(range, refresh === '1' || refresh === 'true');
  }
}
