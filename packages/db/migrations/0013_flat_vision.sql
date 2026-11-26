PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_sample` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`instrument_id` text NOT NULL,
	`kind` text DEFAULT 'riff' NOT NULL,
	`name` text NOT NULL,
	`r2_key` text NOT NULL,
	`duration_ms` integer NOT NULL,
	`note` text,
	`chord` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`instrument_id`) REFERENCES `instrument`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_sample`("id", "user_id", "instrument_id", "kind", "name", "r2_key", "duration_ms", "note", "chord", "created_at") SELECT "id", "user_id", "instrument_id", "kind", "name", "r2_key", "duration_ms", "note", "chord", "created_at" FROM `sample`;--> statement-breakpoint
DROP TABLE `sample`;--> statement-breakpoint
ALTER TABLE `__new_sample` RENAME TO `sample`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `sample_user_idx` ON `sample` (`user_id`);--> statement-breakpoint
CREATE INDEX `sample_instrument_idx` ON `sample` (`instrument_id`);