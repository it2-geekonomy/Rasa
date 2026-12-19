import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingMode, EventStatus, Prisma, VenueType } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { pageArgs, pageMeta } from '../../common/utils/pagination';
import { rethrowPrisma } from '../../common/utils/prisma-error';
import { buildUniqueSlug } from '../../common/utils/slug';
import { CreateEventDto, ListEventsQueryDto, UpdateEventDto } from './dto/event.dto';

const eventTeamMembersInclude = {
  orderBy: { sortOrder: 'asc' as const },
  include: {
    teamMember: {
      select: {
        id: true,
        name: true,
        slug: true,
        pageKind: true,
        artistSlug: true,
        roleLabel: true,
      },
    },
  },
};

const eventArtistsInclude = {
  orderBy: { sortOrder: 'asc' as const },
  include: {
    artist: {
      select: {
        id: true,
        name: true,
        slug: true,
        designation: true,
        profileImage: true,
      },
    },
  },
};

const eventListSelect = {
  id: true,
  title: true,
  slug: true,
  category: true,
  eventType: true,
  bookingMode: true,
  shortDescription: true,
  bannerImage: true,
  status: true,
  isFeatured: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { sessions: true, artists: true } },
  artists: eventArtistsInclude,
} satisfies Prisma.EventSelect;

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateEventDto, adminId: string) {
    const slug = dto.slug?.trim()
      ? dto.slug.trim()
      : await this.uniqueSlug(dto.title);
    const artistIds = await this.validateArtistIds(dto.artistIds);
    const teamMemberIds = await this.validateTeamMemberIds(dto.teamMemberIds);

    try {
      return await this.prisma.event.create({
        data: {
          title: dto.title,
          slug,
          category: dto.category,
          eventType: dto.eventType,
          bookingMode: dto.bookingMode,
          description: dto.description,
          shortDescription: dto.shortDescription,
          bannerImage: dto.bannerImage?.trim() || null,
          status: dto.status,
          isFeatured: dto.isFeatured,
          createdBy: adminId,
          ...(artistIds && artistIds.length > 0
            ? {
                artists: {
                  create: artistIds.map((artistId, index) => ({
                    artistId,
                    sortOrder: index,
                  })),
                },
              }
            : {}),
          ...(teamMemberIds && teamMemberIds.length > 0
            ? {
                teamMembers: {
                  create: teamMemberIds.map((teamMemberId, index) => ({
                    teamMemberId,
                    sortOrder: index,
                  })),
                },
              }
            : {}),
        },
        include: {
          artists: eventArtistsInclude,
          teamMembers: eventTeamMembersInclude,
        },
      });
    } catch (error) {
      rethrowPrisma(error, { unique: 'An event with this slug already exists' });
    }
  }

  async findAll(query: ListEventsQueryDto) {
    const { page, limit, skip, take } = pageArgs(query.page, query.limit);
    const where: Prisma.EventWhereInput = {
      ...(query.category ? { category: query.category } : {}),
      ...(query.eventType ? { eventType: query.eventType } : {}),
      ...(query.bookingMode ? { bookingMode: query.bookingMode } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? { title: { contains: query.search.trim(), mode: 'insensitive' } }
        : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: eventListSelect,
      }),
      this.prisma.event.count({ where }),
    ]);
    return { data, meta: pageMeta(total, page, limit) };
  }

  async findOne(id: string) {
    const event = await this.prisma.event.findUnique({
      where: { id },
      include: {
        admin: { select: { id: true, name: true, email: true } },
        artists: eventArtistsInclude,
        teamMembers: eventTeamMembersInclude,
        sessions: {
          orderBy: { startAt: 'asc' },
          include: { venue: { select: { id: true, name: true, venueType: true } } },
        },
      },
    });
    if (!event) {
      throw new NotFoundException('Event not found');
    }
    return event;
  }

  async update(id: string, dto: UpdateEventDto) {
    const existing = await this.prisma.event.findUnique({
      where: { id },
      select: { id: true, title: true, slug: true },
    });
    if (!existing) {
      throw new NotFoundException('Event not found');
    }

    let slug = dto.slug?.trim();
    if (dto.slug !== undefined && !slug) {
      slug = await this.uniqueSlug(dto.title ?? existing.title, id);
    }

    const artistIds = await this.validateArtistIds(dto.artistIds);
    const teamMemberIds = await this.validateTeamMemberIds(dto.teamMemberIds);

    try {
      return await this.prisma.$transaction(async (tx) => {
        if (artistIds !== undefined) {
          await tx.eventArtist.deleteMany({ where: { eventId: id } });
          if (artistIds.length > 0) {
            await tx.eventArtist.createMany({
              data: artistIds.map((artistId, index) => ({
                eventId: id,
                artistId,
                sortOrder: index,
              })),
            });
          }
        }
        if (teamMemberIds !== undefined) {
          await tx.eventTeamMember.deleteMany({ where: { eventId: id } });
          if (teamMemberIds.length > 0) {
            await tx.eventTeamMember.createMany({
              data: teamMemberIds.map((teamMemberId, index) => ({
                eventId: id,
                teamMemberId,
                sortOrder: index,
              })),
            });
          }
        }
        return tx.event.update({
          where: { id },
          data: {
            title: dto.title,
            slug,
            category: dto.category,
            eventType: dto.eventType,
            bookingMode: dto.bookingMode,
            description: dto.description,
            shortDescription: dto.shortDescription,
            bannerImage:
              dto.bannerImage !== undefined ? dto.bannerImage.trim() || null : undefined,
            status: dto.status,
            isFeatured: dto.isFeatured,
          },
          include: {
            artists: eventArtistsInclude,
            teamMembers: eventTeamMembersInclude,
          },
        });
      });
    } catch (error) {
      rethrowPrisma(error, { unique: 'An event with this slug already exists' });
    }
  }

  async remove(id: string) {
    await this.findOne(id);
    const sessions = await this.prisma.eventSession.count({ where: { eventId: id } });
    if (sessions > 0) {
      throw new ConflictException('This event still has sessions');
    }
    await this.prisma.event.delete({ where: { id } });
    return { id };
  }

  async findPublishedAuditorium() {
    const events = await this.prisma.event.findMany({
      where: { status: EventStatus.PUBLISHED },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        title: true,
        slug: true,
        eventType: true,
        bookingMode: true,
        shortDescription: true,
        description: true,
        category: true,
        bannerImage: true,
        sessions: {
          where: {
            status: { not: 'CANCELLED' },
          },
          orderBy: { startAt: 'asc' },
          select: {
            id: true,
            sessionName: true,
            startAt: true,
            endAt: true,
            capacity: true,
            price: true,
            venue: { select: { id: true, name: true } },
          },
        },
        artists: {
          orderBy: { sortOrder: 'asc' },
          select: {
            role: true,
            sortOrder: true,
            artist: {
              select: {
                id: true,
                slug: true,
                name: true,
                designation: true,
                profileImage: true,
              },
            },
          },
        },
        teamMembers: {
          orderBy: { sortOrder: 'asc' },
          select: {
            role: true,
            sortOrder: true,
            teamMember: {
              select: {
                id: true,
                slug: true,
                name: true,
                pageKind: true,
                artistSlug: true,
                roleLabel: true,
              },
            },
          },
        },
      },
    });
    const withSessions = events.filter((event) => event.sessions.length > 0);
    const cappedIds = withSessions.flatMap((event) =>
      event.sessions.filter((s) => s.capacity != null).map((s) => s.id),
    );
    const bookedBySession = new Map<string, number>();
    if (cappedIds.length > 0) {
      const ttlMinutes = parseInt(process.env.HOLD_TTL_MINUTES ?? '12', 10) || 12;
      const since = new Date(Date.now() - ttlMinutes * 60 * 1000);
      const grouped = await this.prisma.booking.groupBy({
        by: ['eventSessionId'],
        where: {
          eventSessionId: { in: cappedIds },
          OR: [
            { bookingStatus: 'CONFIRMED' },
            { bookingStatus: 'PENDING', createdAt: { gt: since } },
          ],
        },
        _sum: { quantity: true },
      });
      for (const row of grouped) {
        bookedBySession.set(row.eventSessionId, row._sum.quantity ?? 0);
      }
    }
    return withSessions.map((event) => ({
      ...event,
      sessions: event.sessions.map((session) => ({
        ...session,
        remaining:
          session.capacity != null
            ? Math.max(0, session.capacity - (bookedBySession.get(session.id) ?? 0))
            : null,
      })),
    }));
  }

  private async validateArtistIds(rawIds?: string[]) {
    if (rawIds === undefined) return undefined;
    const unique = [...new Set(rawIds)];
    if (unique.length === 0) return [];
    const count = await this.prisma.artist.count({ where: { id: { in: unique } } });
    if (count !== unique.length) {
      throw new BadRequestException('One or more selected artists do not exist');
    }
    return unique;
  }

  private async validateTeamMemberIds(rawIds?: string[]) {
    if (rawIds === undefined) return undefined;
    const unique = [...new Set(rawIds)];
    if (unique.length === 0) return [];
    const count = await this.prisma.teamMember.count({
      where: { id: { in: unique }, isActive: true },
    });
    if (count !== unique.length) {
      throw new BadRequestException('One or more selected team members do not exist');
    }
    return unique;
  }

  private uniqueSlug(title: string, ignoreId?: string) {
    return buildUniqueSlug(
      title,
      async (slug) =>
        (await this.prisma.event.findUnique({ where: { slug }, select: { id: true } }))?.id ?? null,
      ignoreId,
    );
  }
}
