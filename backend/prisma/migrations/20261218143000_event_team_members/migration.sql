CREATE TABLE "event_team_members" (
    "id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "team_member_id" UUID NOT NULL,
    "role" VARCHAR(150),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_team_members_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "event_team_members" ADD CONSTRAINT "event_team_members_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "event_team_members" ADD CONSTRAINT "event_team_members_team_member_id_fkey" FOREIGN KEY ("team_member_id") REFERENCES "team_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX "event_team_members_event_id_team_member_id_key" ON "event_team_members"("event_id", "team_member_id");
CREATE INDEX "event_team_members_event_id_idx" ON "event_team_members"("event_id");
CREATE INDEX "event_team_members_team_member_id_idx" ON "event_team_members"("team_member_id");