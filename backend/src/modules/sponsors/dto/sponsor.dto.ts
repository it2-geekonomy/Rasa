import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { SponsorTier } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class CreateSponsorDto {
  @ApiProperty({ example: 'INVIGA', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({ enum: SponsorTier, example: SponsorTier.ROOTS_PARTNER })
  @IsEnum(SponsorTier)
  tier: SponsorTier;

  @ApiPropertyOptional({
    example: 'Travel Partner',
    maxLength: 120,
    description: 'Custom partner heading when tier is CUSTOM_PARTNER',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  partnerLabel?: string;

  @ApiProperty({ example: 'https://cdn.example.com/rasa/sponsors/inviga.png' })
  @IsString()
  @IsNotEmpty()
  logoUrl: string;

  @ApiPropertyOptional({ example: 1, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  displayOrder?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateSponsorDto extends PartialType(CreateSponsorDto) {}

export class ListSponsorsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: 'inviga' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: SponsorTier })
  @IsOptional()
  @IsEnum(SponsorTier)
  tier?: SponsorTier;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return undefined;
  })
  @IsBoolean()
  isActive?: boolean;
}
