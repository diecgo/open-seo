ALTER TABLE "local_rank_trackers" ADD COLUMN "weekly_checks" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "local_rank_trackers" ADD COLUMN "next_check_at" text;--> statement-breakpoint
UPDATE "local_rank_trackers" SET "next_check_at" = '2026-12-16T05:00:00.000Z';