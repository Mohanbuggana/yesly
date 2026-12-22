-- CreateTable
CREATE TABLE "invitations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" VARCHAR(16) NOT NULL,
    "host_name" VARCHAR(255),
    "host_phone" VARCHAR(32),
    "title" VARCHAR(255) NOT NULL,
    "event_date" DATE NOT NULL,
    "event_time" VARCHAR(32),
    "venue" VARCHAR(255),
    "address" TEXT,
    "message" TEXT,
    "theme" VARCHAR(32) NOT NULL DEFAULT 'marigold',
    "image_data" BYTEA,
    "image_mime" VARCHAR(64),
    "image_name" VARCHAR(255),
    "allow_maybe" BOOLEAN NOT NULL DEFAULT true,
    "ask_headcount" BOOLEAN NOT NULL DEFAULT true,
    "rsvp_deadline" DATE,
    "status" VARCHAR(20) NOT NULL DEFAULT 'live',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invitation_rsvps" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "invitation_id" UUID NOT NULL,
    "guest_name" VARCHAR(255) NOT NULL,
    "guest_phone" VARCHAR(32),
    "response" VARCHAR(10) NOT NULL,
    "headcount" INTEGER NOT NULL DEFAULT 1,
    "note" TEXT,
    "edit_token" UUID NOT NULL DEFAULT gen_random_uuid(),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invitation_rsvps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rate_hits" (
    "key" VARCHAR(128) NOT NULL,
    "bucket" TIMESTAMPTZ NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "rate_hits_pkey" PRIMARY KEY ("key","bucket")
);

-- CreateIndex
CREATE UNIQUE INDEX "invitations_slug_key" ON "invitations"("slug");

-- CreateIndex
CREATE INDEX "invitations_event_date_idx" ON "invitations"("event_date");

-- CreateIndex
CREATE INDEX "invitation_rsvps_invitation_id_idx" ON "invitation_rsvps"("invitation_id");

-- CreateIndex
CREATE INDEX "invitation_rsvps_edit_token_idx" ON "invitation_rsvps"("edit_token");

-- CreateIndex
CREATE INDEX "rate_hits_bucket_idx" ON "rate_hits"("bucket");

-- AddForeignKey
ALTER TABLE "invitation_rsvps" ADD CONSTRAINT "invitation_rsvps_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Expression indexes Prisma's schema language cannot express.
-- Dedup backstop: two taps in the same millisecond still collapse to one reply.
CREATE UNIQUE INDEX IF NOT EXISTS "ux_invitation_rsvp_guest"
  ON "invitation_rsvps" ("invitation_id", lower("guest_name"), coalesce("guest_phone", ''));
CREATE INDEX IF NOT EXISTS "idx_invitation_rsvps_invite_response"
  ON "invitation_rsvps" ("invitation_id", "response");
