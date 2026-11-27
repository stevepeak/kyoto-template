CREATE TABLE `artist` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`photo_url` text,
	`bio` text,
	`email` text,
	`phone` text,
	`instagram_url` text,
	`facebook_url` text,
	`youtube_url` text,
	`spotify_url` text,
	`website_url` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `artist_user_name_idx` ON `artist` (`user_id`,`name`);--> statement-breakpoint
CREATE TABLE `event_artist` (
	`event_id` text NOT NULL,
	`artist_id` text NOT NULL,
	`position` integer NOT NULL,
	PRIMARY KEY(`event_id`, `artist_id`),
	FOREIGN KEY (`event_id`) REFERENCES `event`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`artist_id`) REFERENCES `artist`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `event_artist_artist_idx` ON `event_artist` (`artist_id`);