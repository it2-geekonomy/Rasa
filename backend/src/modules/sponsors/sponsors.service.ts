import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, SponsorTier } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { pageArgs, pageMeta } from '../../common/utils/pagination';
import { rethrowPrisma } from '../../common/utils/prisma-error';
import { CreateSponsorDto, ListSponsorsQueryDto, UpdateSponsorDto } from './dto/sponsor.dto';

const TIER_PRIORITY: Record<SponsorTier, number> = {
  TITLE_SPONSOR: 0,
  RASA_PARTNER: 1,
  ROOTS_PARTNER: 2,
  RHYTHM_PARTNER: 3,
  RAAGA_PARTNER: 4,
  INDIVIDUALS: 5,
  WEBSITE_PARTNER: 6,
  EVENT_PARTNER: 7,
  HOSPITALITY_PARTNER: 8,
  CUSTOM_PARTNER: 9,
};

const sponsorSelect = {
  id: true,
  name: true,
  tier: true,
  partnerLabel: true,
  logoUrl: true,
  displayOrder: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.SponsorSelect;

@Injectable()
export class SponsorsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateSponsorDto) {
    const partnerLabel =
      dto.tier === SponsorTier.CUSTOM_PARTNER ? dto.partnerLabel?.trim() || null : null;
    if (dto.tier === SponsorTier.CUSTOM_PARTNER && !partnerLabel) {
      throw new BadRequestException('Partner title is required for Custom Partner');
    }

    try {
      return await this.prisma.sponsor.create({
        data: {
          name: dto.name.trim(),
          tier: dto.tier,
          partnerLabel,
          logoUrl: dto.logoUrl.trim(),
          displayOrder: dto.displayOrder ?? 0,
          isActive: dto.isActive ?? true,
        },
        select: sponsorSelect,
      });
    } catch (error) {
      rethrowPrisma(error, {});
    }
  }

  async findAll(query: ListSponsorsQueryDto) {
    const { page, limit, skip, take } = pageArgs(query.page, query.limit);
    const where: Prisma.SponsorWhereInput = {
      ...(query.tier ? { tier: query.tier } : {}),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(query.search
        ? {
            name: { contains: query.search.trim(), mode: 'insensitive' },
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.sponsor.findMany({
        where,
        skip,
        take,
        orderBy: [{ tier: 'asc' }, { displayOrder: 'asc' }, { name: 'asc' }],
        select: sponsorSelect,
      }),
      this.prisma.sponsor.count({ where }),
    ]);

    return { data: rows, meta: pageMeta(total, page, limit) };
  }

  async findAllPublic() {
    const rows = await this.prisma.sponsor.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }, { name: 'asc' }],
      select: sponsorSelect,
    });

    rows.sort(
      (a, b) =>
        TIER_PRIORITY[a.tier] - TIER_PRIORITY[b.tier] ||
        (a.partnerLabel ?? '').localeCompare(b.partnerLabel ?? '') ||
        a.displayOrder - b.displayOrder ||
        a.name.localeCompare(b.name),
    );

    return rows;
  }

  async findOne(id: string) {
    const sponsor = await this.prisma.sponsor.findUnique({
      where: { id },
      select: sponsorSelect,
    });
    if (!sponsor) {
      throw new NotFoundException('Sponsor not found');
    }
    return sponsor;
  }

  async update(id: string, dto: UpdateSponsorDto) {
    const existing = await this.findOne(id);
    const nextTier = dto.tier ?? existing.tier;
    let nextPartnerLabel: string | null | undefined;
    if (nextTier === SponsorTier.CUSTOM_PARTNER) {
      const candidate =
        dto.partnerLabel !== undefined ? dto.partnerLabel.trim() : existing.partnerLabel?.trim();
      if (!candidate) {
        throw new BadRequestException('Partner title is required for Custom Partner');
      }
      nextPartnerLabel = candidate;
    } else if (dto.tier !== undefined || dto.partnerLabel !== undefined) {
      nextPartnerLabel = null;
    }

    try {
      return await this.prisma.sponsor.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.tier !== undefined ? { tier: dto.tier } : {}),
          ...(nextPartnerLabel !== undefined ? { partnerLabel: nextPartnerLabel } : {}),
          ...(dto.logoUrl !== undefined ? { logoUrl: dto.logoUrl.trim() } : {}),
          ...(dto.displayOrder !== undefined ? { displayOrder: dto.displayOrder } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
        select: sponsorSelect,
      });
    } catch (error) {
      rethrowPrisma(error, {});
    }
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.sponsor.delete({ where: { id } });
    return { deleted: true };
  }
}
