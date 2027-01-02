-- CreateEnum
CREATE TYPE "SponsorTier" AS ENUM ('TITLE_SPONSOR', 'RASA_PARTNER', 'ROOTS_PARTNER', 'RHYTHM_PARTNER', 'RAAGA_PARTNER', 'INDIVIDUALS');

-- CreateTable
CREATE TABLE "sponsors" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "tier" "SponsorTier" NOT NULL,
    "logo_url" TEXT NOT NULL,
    "website_url" TEXT,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sponsors_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sponsors_tier_is_active_display_order_idx" ON "sponsors"("tier", "is_active", "display_order");