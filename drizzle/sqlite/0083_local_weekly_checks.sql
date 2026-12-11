ALTER TABLE `local_rank_trackers` ADD `weekly_checks` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `local_rank_trackers` ADD `next_check_at` text;--> statement-breakpoint
UPDATE `local_rank_trackers` SET `next_check_at` = '2026-12-16T05:00:00.000Z';