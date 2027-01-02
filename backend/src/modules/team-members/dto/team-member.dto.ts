import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { TeamMemberPageKind } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class ProgrammeLinkDto {
  @ApiProperty({ example: 'Interactive discussion — Mahabharata' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  label: string;

  @ApiProperty({ example: '/events/interactive-discussion-mahabharata' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  href: string;
}

export class CreateTeamMemberDto {
  @ApiProperty({ example: 'Dr. B.S. Ajaikumar' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiPropertyOptional({ example: 'dr-bs-ajaikumar' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  slug?: string;

  @ApiProperty({ example: 'Festival Patron & Advisor' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  roleLabel: string;

  @ApiPropertyOptional({
    description: 'Short lines under the name on the profile page (plain text, line breaks allowed)',
  })
  @IsOptional()
  @IsString()
  headline?: string;

  @ApiPropertyOptional({ description: 'Teaser on the Team page card' })
  @IsOptional()
  @IsString()
  cardSummary?: string;

  @ApiPropertyOptional({ description: 'Full bio on the standalone profile page' })
  @IsOptional()
  @IsString()
  biography?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  profileImage?: string;

  @ApiPropertyOptional({ example: 'bsa', description: 'Static img-map key when no uploaded image' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  imageKey?: string;

  @ApiPropertyOptional({ default: '50% 30%' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  imageObjectPosition?: string;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  showOnTeamPage?: boolean;

  @ApiPropertyOptional({ enum: TeamMemberPageKind, default: TeamMemberPageKind.TEAM_PROFILE })
  @IsOptional()
  @IsEnum(TeamMemberPageKind)
  pageKind?: TeamMemberPageKind;

  @ApiPropertyOptional({
    example: 'aagnika',
    description: 'When pageKind is ARTIST_LINK, card links to /artists/:slug',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  artistSlug?: string;

  @ApiPropertyOptional({ type: [ProgrammeLinkDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProgrammeLinkDto)
  programmeLinks?: ProgrammeLinkDto[];

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ type: [String], description: 'Gallery image URLs (same as Artists)' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photoUrls?: string[];
}

export class UpdateTeamMemberDto extends PartialType(CreateTeamMemberDto) {}

export class ListTeamMembersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return undefined;
  })
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return undefined;
  })
  @IsBoolean()
  showOnTeamPage?: boolean;
}