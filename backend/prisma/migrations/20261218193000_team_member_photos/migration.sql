CREATE TABLE "team_member_photos" (
    "id" UUID NOT NULL,
    "team_member_id" UUID NOT NULL,
    "image_url" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "team_member_photos_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "team_member_photos_team_member_id_idx" ON "team_member_photos"("team_member_id");

ALTER TABLE "team_member_photos"
ADD CONSTRAINT "team_member_photos_team_member_id_fkey"
FOREIGN KEY ("team_member_id") REFERENCES "team_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;