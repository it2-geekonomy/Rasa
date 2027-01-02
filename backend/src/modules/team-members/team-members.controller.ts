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
import {
  CreateTeamMemberDto,
  ListTeamMembersQueryDto,
  UpdateTeamMemberDto,
} from './dto/team-member.dto';
import { TeamMembersService } from './team-members.service';

@ApiTags('Team members')
@ApiBearerAuth()
@Controller('team-members')
export class TeamMembersController {
  constructor(private readonly teamMembers: TeamMembersService) {}

  @Post()
  @ApiOperation({ summary: 'Create a team member profile' })
  create(@Body() dto: CreateTeamMemberDto) {
    return this.teamMembers.create(dto);
  }

  @Public()
  @Get('public/team-page')
  @ApiOperation({ summary: 'List team cards for /team' })
  findTeamPagePublic() {
    return this.teamMembers.findAllPublicTeamPage();
  }

  @Public()
  @Get('public/slug/:slug')
  @ApiOperation({ summary: 'Standalone team profile by slug' })
  findBySlugPublic(@Param('slug') slug: string) {
    return this.teamMembers.findBySlugPublic(slug);
  }

  @Get()
  @ApiOperation({ summary: 'List team members (admin)' })
  findAll(@Query() query: ListTeamMembersQueryDto) {
    return this.teamMembers.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get team member by id' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.teamMembers.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update team member' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTeamMemberDto) {
    return this.teamMembers.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete team member' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.teamMembers.remove(id);
  }
}