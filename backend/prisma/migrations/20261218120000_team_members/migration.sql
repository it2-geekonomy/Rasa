CREATE TYPE "TeamMemberPageKind" AS ENUM ('TEAM_PROFILE', 'ARTIST_LINK');

CREATE TABLE "team_members" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "slug" VARCHAR(255) NOT NULL,
    "role_label" VARCHAR(255) NOT NULL,
    "headline" TEXT,
    "card_summary" TEXT,
    "biography" TEXT,
    "profile_image" TEXT,
    "image_key" VARCHAR(80),
    "image_object_position" VARCHAR(32) NOT NULL DEFAULT '50% 30%',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "show_on_team_page" BOOLEAN NOT NULL DEFAULT true,
    "page_kind" "TeamMemberPageKind" NOT NULL DEFAULT 'TEAM_PROFILE',
    "artist_slug" VARCHAR(255),
    "programme_links" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "team_members_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "team_members_slug_key" ON "team_members"("slug");
CREATE INDEX "team_members_show_on_team_page_sort_order_idx" ON "team_members"("show_on_team_page", "sort_order");