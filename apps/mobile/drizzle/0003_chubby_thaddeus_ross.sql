PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_archives` (
	`id` text PRIMARY KEY NOT NULL,
	`timer_id` text,
	`start_at` integer DEFAULT (unixepoch()) NOT NULL,
	`end_at` integer DEFAULT (unixepoch()) NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`synced_updated_at` integer,
	CONSTRAINT "start_at_before_end_at" CHECK("start_at" <= "end_at")
);
--> statement-breakpoint
INSERT INTO `__new_archives`("id", "timer_id", "start_at", "end_at", "created_at", "updated_at") SELECT "id", "timer_id", "start_at", "end_at", "created_at", "updated_at" FROM `archives`;--> statement-breakpoint
DROP TABLE `archives`;--> statement-breakpoint
ALTER TABLE `__new_archives` RENAME TO `archives`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `archives_timer_id_idx` ON `archives` (`timer_id`);--> statement-breakpoint
CREATE INDEX `archives_start_at_idx` ON `archives` (`start_at`);--> statement-breakpoint
CREATE INDEX `archives_end_at_idx` ON `archives` (`end_at`);