CREATE TABLE `band` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`logo` text,
	`metadata` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `band_slug_unique` ON `band` (`slug`);--> statement-breakpoint
CREATE TABLE `invitation` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`email` text NOT NULL,
	`role` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`inviter_id` text NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `band`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`inviter_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `invitation_band_idx` ON `invitation` (`organization_id`);--> statement-breakpoint
CREATE INDEX `invitation_email_idx` ON `invitation` (`email`);--> statement-breakpoint
CREATE TABLE `member` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`user_id` text NOT NULL,
	`role` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `band`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `member_band_user_uniq` ON `member` (`organization_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `member_user_idx` ON `member` (`user_id`);--> statement-breakpoint
ALTER TABLE `session` ADD `active_organization_id` text;--> statement-breakpoint
ALTER TABLE `artist` ADD `band_id` text REFERENCES band(id);--> statement-breakpoint
ALTER TABLE `custom_chord` ADD `band_id` text REFERENCES band(id);--> statement-breakpoint
ALTER TABLE `event` ADD `band_id` text REFERENCES band(id);--> statement-breakpoint
ALTER TABLE `fan` ADD `band_id` text REFERENCES band(id);--> statement-breakpoint
ALTER TABLE `instrument` ADD `band_id` text REFERENCES band(id);--> statement-breakpoint
ALTER TABLE `regular_event` ADD `band_id` text REFERENCES band(id);--> statement-breakpoint
ALTER TABLE `sample` ADD `band_id` text REFERENCES band(id);--> statement-breakpoint
ALTER TABLE `song` ADD `band_id` text REFERENCES band(id);--> statement-breakpoint
ALTER TABLE `song_media` ADD `band_id` text REFERENCES band(id);--> statement-breakpoint
ALTER TABLE `song_suggestion` ADD `band_id` text REFERENCES band(id);--> statement-breakpoint
ALTER TABLE `song_tag` ADD `band_id` text REFERENCES band(id);--> statement-breakpoint
ALTER TABLE `subscriber` ADD `band_id` text REFERENCES band(id);