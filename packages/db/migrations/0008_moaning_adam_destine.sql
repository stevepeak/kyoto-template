CREATE TABLE `regular_event` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`schedule` text NOT NULL,
	`location` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `regular_event_user_idx` ON `regular_event` (`user_id`);--> statement-breakpoint
CREATE TABLE `song_suggestion` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`link` text,
	`notes` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `subscriber` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text,
	`email` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `subscriber_email_unique` ON `subscriber` (`email`);--> statement-breakpoint
ALTER TABLE `event` ADD `time` text;--> statement-breakpoint
ALTER TABLE `event` ADD `location` text;--> statement-breakpoint
ALTER TABLE `event` ADD `link` text;--> statement-breakpoint
ALTER TABLE `song` ADD `type` text;--> statement-breakpoint
ALTER TABLE `song` ADD `youtube_url` text;--> statement-breakpoint
ALTER TABLE `song` ADD `spotify_url` text;--> statement-breakpoint
ALTER TABLE `song` ADD `recording_url` text;--> statement-breakpoint
ALTER TABLE `song` ADD `is_public` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `song` ADD `tags` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `song` ADD `lyrics` text;