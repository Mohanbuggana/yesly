-- Prisma's schema language cannot express CHECK constraints. These back up the
-- app-level validation so a bad write through any other path fails loudly.
-- (theme is left unconstrained on purpose: new themes would need a migration.)
ALTER TABLE "invitations"
  ADD CONSTRAINT "invitations_status_check" CHECK ("status" IN ('draft', 'live', 'closed'));

ALTER TABLE "invitation_rsvps"
  ADD CONSTRAINT "invitation_rsvps_response_check" CHECK ("response" IN ('yes', 'no', 'maybe')),
  ADD CONSTRAINT "invitation_rsvps_headcount_check" CHECK ("headcount" >= 0);
