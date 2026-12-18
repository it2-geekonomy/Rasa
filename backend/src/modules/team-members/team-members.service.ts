import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TeamMemberPageKind } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { pageArgs, pageMeta } from '../../common/utils/pagination';
import { rethrowPrisma } from '../../common/utils/prisma-error';
import { buildUniqueSlug } from '../../common/utils/slug';
import {
  CreateTeamMemberDto,
  ListTeamMembersQueryDto,
  UpdateTeamMemberDto,
} from './dto/team-member.dto';

const select = {
  id: true,
  name: true,
  slug: true,
  roleLabel: true,
  headline: true,
  cardSummary: true,
  biography: true,
  profileImage: true,
  imageKey: true,
  imageObjectPosition: true,
  sortOrder: true,
  showOnTeamPage: true,
  pageKind: true,
  artistSlug: true,
  programmeLinks: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.TeamMemberSelect;

@Injectable()
export class TeamMembersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateTeamMemberDto) {
    const slug = dto.slug?.trim() || (await this.uniqueSlug(dto.name));
    const pageKind = dto.pageKind ?? TeamMemberPageKind.TEAM_PROFILE;
    try {
      return await this.prisma.teamMember.create({
        data: this.toData(dto, slug, pageKind),
        select,
      });
    } catch (error) {
      rethrowPrisma(error, { unique: 'A team member with this slug already exists' });
    }
  }

  async findAll(query: ListTeamMembersQueryDto) {
    const { page, limit, skip, take } = pageArgs(query.page, query.limit);
    const where = this.adminWhere(query);
    const [data, total] = await Promise.all([
      this.prisma.teamMember.findMany({ where, skip, take, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], select }),
      this.prisma.teamMember.count({ where }),
    ]);
    return { data, meta: pageMeta(total, page, limit) };
  }

  async findAllPublicTeamPage() {
    return this.prisma.teamMember.findMany({
      where: { isActive: true, showOnTeamPage: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select,
    });
  }

  async findBySlugPublic(slug: string) {
    const row = await this.prisma.teamMember.findFirst({
      where: {
        slug: slug.trim().toLowerCase(),
        isActive: true,
        pageKind: TeamMemberPageKind.TEAM_PROFILE,
      },
      select,
    });
    if (!row) throw new NotFoundException('Team profile not found');
    return row;
  }

  async findOne(id: string) {
    const row = await this.prisma.teamMember.findUnique({ where: { id }, select });
    if (!row) throw new NotFoundException('Team member not found');
    return row;
  }

  async update(id: string, dto: UpdateTeamMemberDto) {
    await this.findOne(id);
    let slug: string | undefined;
    if (dto.slug?.trim()) slug = dto.slug.trim();
    else if (dto.name?.trim()) slug = await this.uniqueSlug(dto.name, id);

    try {
      return await this.prisma.teamMember.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(slug ? { slug } : {}),
          ...(dto.roleLabel !== undefined ? { roleLabel: dto.roleLabel.trim() } : {}),
          ...(dto.headline !== undefined ? { headline: dto.headline?.trim() || null } : {}),
          ...(dto.cardSummary !== undefined ? { cardSummary: dto.cardSummary?.trim() || null } : {}),
          ...(dto.biography !== undefined ? { biography: dto.biography?.trim() || null } : {}),
          ...(dto.profileImage !== undefined ? { profileImage: dto.profileImage?.trim() || null } : {}),
          ...(dto.imageKey !== undefined ? { imageKey: dto.imageKey?.trim() || null } : {}),
          ...(dto.imageObjectPosition !== undefined
            ? { imageObjectPosition: dto.imageObjectPosition.trim() || '50% 30%' }
            : {}),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
          ...(dto.showOnTeamPage !== undefined ? { showOnTeamPage: dto.showOnTeamPage } : {}),
          ...(dto.pageKind !== undefined ? { pageKind: dto.pageKind } : {}),
          ...(dto.artistSlug !== undefined ? { artistSlug: dto.artistSlug?.trim() || null } : {}),
          ...(dto.programmeLinks !== undefined
            ? { programmeLinks: dto.programmeLinks as unknown as Prisma.InputJsonValue }
            : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
        select,
      });
    } catch (error) {
      rethrowPrisma(error, { unique: 'A team member with this slug already exists' });
    }
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.teamMember.delete({ where: { id } });
    return { ok: true };
  }

  private adminWhere(query: ListTeamMembersQueryDto): Prisma.TeamMemberWhereInput {
    return {
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(query.showOnTeamPage !== undefined ? { showOnTeamPage: query.showOnTeamPage } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search.trim(), mode: 'insensitive' } },
              { roleLabel: { contains: query.search.trim(), mode: 'insensitive' } },
              { slug: { contains: query.search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };
  }

  private toData(dto: CreateTeamMemberDto, slug: string, pageKind: TeamMemberPageKind) {
    return {
      name: dto.name.trim(),
      slug,
      roleLabel: dto.roleLabel.trim(),
      headline: dto.headline?.trim() || null,
      cardSummary: dto.cardSummary?.trim() || null,
      biography: dto.biography?.trim() || null,
      profileImage: dto.profileImage?.trim() || null,
      imageKey: dto.imageKey?.trim() || null,
      imageObjectPosition: dto.imageObjectPosition?.trim() || '50% 30%',
      sortOrder: dto.sortOrder ?? 0,
      showOnTeamPage: dto.showOnTeamPage ?? true,
      pageKind,
      artistSlug:
        pageKind === TeamMemberPageKind.ARTIST_LINK ? dto.artistSlug?.trim() || null : null,
      programmeLinks: (dto.programmeLinks ?? null) as unknown as Prisma.InputJsonValue | null,
      isActive: dto.isActive ?? true,
    };
  }

  private async uniqueSlug(name: string, excludeId?: string) {
    return buildUniqueSlug(
      name,
      async (candidate) => {
        const found = await this.prisma.teamMember.findFirst({
          where: { slug: candidate },
          select: { id: true },
        });
        return found?.id ?? null;
      },
      excludeId,
    );
  }
}