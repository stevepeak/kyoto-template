CREATE TABLE `song_tag` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `song_tag_user_name_idx` ON `song_tag` (`user_id`,`name`);--> statement-breakpoint
ALTER TABLE `song` ADD `piano_voicings` text DEFAULT '{}' NOT NULL;