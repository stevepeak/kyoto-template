PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_song` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`title` text NOT NULL,
	`artist` text,
	`key` text,
	`capo` integer,
	`bpm` integer,
	`beats_per_bar` integer DEFAULT 4 NOT NULL,
	`bars_per_row` integer DEFAULT 2 NOT NULL,
	`type` text,
	`youtube_url` text,
	`spotify_url` text,
	`recording_url` text,
	`is_public` integer DEFAULT false NOT NULL,
	`tags` text DEFAULT '[]' NOT NULL,
	`lyrics` text,
	`piano_voicings` text DEFAULT '{}' NOT NULL,
	`meaning` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_song`("id", "user_id", "title", "artist", "key", "capo", "bpm", "beats_per_bar", "bars_per_row", "type", "youtube_url", "spotify_url", "recording_url", "is_public", "tags", "lyrics", "piano_voicings", "meaning", "created_at", "updated_at") SELECT "id", "user_id", "title", "artist", "key", "capo", "bpm", "beats_per_bar", "bars_per_row", "type", "youtube_url", "spotify_url", "recording_url", "is_public", "tags", "lyrics", "piano_voicings", "meaning", "created_at", "updated_at" FROM `song`;--> statement-breakpoint
DROP TABLE `song`;--> statement-breakpoint
ALTER TABLE `__new_song` RENAME TO `song`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `song_user_title_idx` ON `song` (`user_id`,`title`);