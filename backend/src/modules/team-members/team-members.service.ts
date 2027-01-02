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

const teamMemberSelect = {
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
  photos: {
    orderBy: { createdAt: 'asc' as const },
    select: { id: true, imageUrl: true, createdAt: true },
  },
  _count: { select: { events: true, photos: true } },
} satisfies Prisma.TeamMemberSelect;

/** Admin table — no biography blobs or photo URL lists (same weight as artists list). */
const teamMemberListSelect = {
  id: true,
  name: true,
  slug: true,
  roleLabel: true,
  profileImage: true,
  imageKey: true,
  pageKind: true,
  artistSlug: true,
  sortOrder: true,
  showOnTeamPage: true,
  isActive: true,
  _count: { select: { events: true, photos: true } },
} satisfies Prisma.TeamMemberSelect;

const publicCardSelect = {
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
} satisfies Prisma.TeamMemberSelect;

@Injectable()
export class TeamMembersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateTeamMemberDto) {
    const slug = dto.slug?.trim() || (await this.uniqueSlug(dto.name));
    const pageKind = dto.pageKind ?? TeamMemberPageKind.TEAM_PROFILE;
    const photoUrls = (dto.photoUrls ?? []).map((u) => u.trim()).filter(Boolean);
    try {
      return await this.prisma.teamMember.create({
        data: {
          ...this.toData(dto, slug, pageKind),
          ...(photoUrls.length > 0
            ? {
                photos: {
                  create: photoUrls.map((imageUrl) => ({ imageUrl })),
                },
              }
            : {}),
        },
        select: teamMemberSelect,
      });
    } catch (error) {
      rethrowPrisma(error, { unique: 'A team member with this slug already exists' });
    }
  }

  async findAll(query: ListTeamMembersQueryDto) {
    const { page, limit, skip, take } = pageArgs(query.page, query.limit);
    const where = this.adminWhere(query);
    const [data, total] = await Promise.all([
      this.prisma.teamMember.findMany({
        where,
        skip,
        take,
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: teamMemberListSelect,
      }),
      this.prisma.teamMember.count({ where }),
    ]);
    return { data, meta: pageMeta(total, page, limit) };
  }

  async findAllPublicTeamPage() {
    return this.prisma.teamMember.findMany({
      where: { isActive: true, showOnTeamPage: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: publicCardSelect,
    });
  }

  async findBySlugPublic(slug: string) {
    const row = await this.prisma.teamMember.findFirst({
      where: {
        slug: slug.trim().toLowerCase(),
        isActive: true,
        pageKind: TeamMemberPageKind.TEAM_PROFILE,
      },
      include: {
        photos: {
          orderBy: { createdAt: 'asc' },
          select: { id: true, imageUrl: true, createdAt: true },
        },
        events: {
          where: { event: { status: 'PUBLISHED' } },
          orderBy: { sortOrder: 'asc' },
          include: {
            event: {
              select: {
                id: true,
                title: true,
                slug: true,
                shortDescription: true,
                category: true,
                eventType: true,
                bookingMode: true,
                status: true,
                sessions: {
                  where: { status: { not: 'CANCELLED' } },
                  orderBy: { startAt: 'asc' },
                  select: {
                    id: true,
                    sessionName: true,
                    startAt: true,
                    endAt: true,
                    price: true,
                    status: true,
                    venue: { select: { id: true, name: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!row) throw new NotFoundException('Team profile not found');
    return row;
  }

  async findOne(id: string) {
    const row = await this.prisma.teamMember.findUnique({
      where: { id },
      select: {
        ...teamMemberSelect,
        events: {
          orderBy: { sortOrder: 'asc' },
          include: {
            event: {
              select: {
                id: true,
                title: true,
                status: true,
                category: true,
                bookingMode: true,
              },
            },
          },
        },
      },
    });
    if (!row) throw new NotFoundException('Team member not found');
    return row;
  }

  async update(id: string, dto: UpdateTeamMemberDto) {
    await this.findOne(id);
    let slug: string | undefined;
    if (dto.slug?.trim()) slug = dto.slug.trim();
    else if (dto.name?.trim()) slug = await this.uniqueSlug(dto.name, id);

    const photoUrls =
      dto.photoUrls !== undefined ? dto.photoUrls.map((u) => u.trim()).filter(Boolean) : undefined;

    try {
      return await this.prisma.$transaction(async (tx) => {
        if (photoUrls !== undefined) {
          await tx.teamMemberPhoto.deleteMany({ where: { teamMemberId: id } });
          if (photoUrls.length > 0) {
            await tx.teamMemberPhoto.createMany({
              data: photoUrls.map((imageUrl) => ({ teamMemberId: id, imageUrl })),
            });
          }
        }

        return tx.teamMember.update({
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
          select: teamMemberSelect,
        });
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