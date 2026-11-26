CREATE TABLE `instrument` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `instrument_user_idx` ON `instrument` (`user_id`);--> statement-breakpoint
CREATE TABLE `sample` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`instrument_id` text,
	`name` text NOT NULL,
	`r2_key` text NOT NULL,
	`duration_ms` integer NOT NULL,
	`note` text,
	`chord` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`instrument_id`) REFERENCES `instrument`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `sample_user_idx` ON `sample` (`user_id`);--> statement-breakpoint
CREATE INDEX `sample_instrument_idx` ON `sample` (`instrument_id`);