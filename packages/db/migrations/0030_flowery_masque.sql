-- Hand-tuned (see `.claude/plans`/the bands change): rebuilding a parent
-- table on D1 cascade-deletes its children — D1 ignores `foreign_keys=OFF` —
-- so child rows are kept aside first and put back at the end.
CREATE TABLE `__keep_event_song` AS SELECT * FROM `event_song`;--> statement-breakpoint
CREATE TABLE `__keep_event_rsvp` AS SELECT * FROM `event_rsvp`;--> statement-breakpoint
CREATE TABLE `__keep_event_artist` AS SELECT * FROM `event_artist`;--> statement-breakpoint
CREATE TABLE `__keep_sample` AS SELECT "id", "band_id", "instrument_id", "kind", "name", "r2_key", "duration_ms", "note", "chord", "created_at" FROM `sample`;--> statement-breakpoint
CREATE TABLE `__keep_song_media` AS SELECT "id", "band_id", "song_id", "kind", "name", "r2_key", "content_type", "size_bytes", "created_at" FROM `song_media`;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_artist` (
	`id` text PRIMARY KEY NOT NULL,
	`band_id` text NOT NULL,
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
	FOREIGN KEY (`band_id`) REFERENCES `band`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_artist`("id", "band_id", "name", "photo_url", "bio", "email", "phone", "instagram_url", "facebook_url", "youtube_url", "spotify_url", "website_url", "created_at") SELECT "id", "band_id", "name", "photo_url", "bio", "email", "phone", "instagram_url", "facebook_url", "youtube_url", "spotify_url", "website_url", "created_at" FROM `artist`;--> statement-breakpoint
DROP TABLE `artist`;--> statement-breakpoint
ALTER TABLE `__new_artist` RENAME TO `artist`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `artist_band_name_idx` ON `artist` (`band_id`,`name`);--> statement-breakpoint
CREATE TABLE `__new_custom_chord` (
	`id` text PRIMARY KEY NOT NULL,
	`band_id` text NOT NULL,
	`name` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`band_id`) REFERENCES `band`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_custom_chord`("id", "band_id", "name", "created_at") SELECT "id", "band_id", "name", "created_at" FROM `custom_chord`;--> statement-breakpoint
DROP TABLE `custom_chord`;--> statement-breakpoint
ALTER TABLE `__new_custom_chord` RENAME TO `custom_chord`;--> statement-breakpoint
CREATE UNIQUE INDEX `custom_chord_band_name_idx` ON `custom_chord` (`band_id`,`name`);--> statement-breakpoint
CREATE TABLE `__new_event` (
	`id` text PRIMARY KEY NOT NULL,
	`band_id` text NOT NULL,
	`name` text NOT NULL,
	`icon` text,
	`cover_url` text,
	`description` text,
	`date` text,
	`time` text,
	`location` text,
	`link` text,
	`maps_url` text,
	`youtube_url` text,
	`venmo_url` text,
	`link_title` text,
	`maps_title` text,
	`youtube_title` text,
	`venmo_title` text,
	`is_live` integer DEFAULT false NOT NULL,
	`show_songs` integer DEFAULT false NOT NULL,
	`is_rsvp_open` integer DEFAULT true NOT NULL,
	`show_rsvp_count` integer DEFAULT false NOT NULL,
	`share_title` text,
	`share_description` text,
	`share_image` text DEFAULT 'cover' NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`band_id`) REFERENCES `band`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_event`("id", "band_id", "name", "icon", "cover_url", "description", "date", "time", "location", "link", "maps_url", "youtube_url", "venmo_url", "link_title", "maps_title", "youtube_title", "venmo_title", "is_live", "show_songs", "is_rsvp_open", "show_rsvp_count", "share_title", "share_description", "share_image", "created_at") SELECT "id", "band_id", "name", "icon", "cover_url", "description", "date", "time", "location", "link", "maps_url", "youtube_url", "venmo_url", "link_title", "maps_title", "youtube_title", "venmo_title", "is_live", "show_songs", "is_rsvp_open", "show_rsvp_count", "share_title", "share_description", "share_image", "created_at" FROM `event`;--> statement-breakpoint
DROP TABLE `event`;--> statement-breakpoint
ALTER TABLE `__new_event` RENAME TO `event`;--> statement-breakpoint
CREATE INDEX `event_band_idx` ON `event` (`band_id`);--> statement-breakpoint
CREATE TABLE `__new_fan` (
	`id` text PRIMARY KEY NOT NULL,
	`band_id` text NOT NULL,
	`name` text,
	`email` text,
	`phone` text,
	`notes` text,
	`instagram_url` text,
	`facebook_url` text,
	`link_url` text,
	`link_title` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`band_id`) REFERENCES `band`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_fan`("id", "band_id", "name", "email", "phone", "notes", "instagram_url", "facebook_url", "link_url", "link_title", "created_at") SELECT "id", "band_id", "name", "email", "phone", "notes", "instagram_url", "facebook_url", "link_url", "link_title", "created_at" FROM `fan`;--> statement-breakpoint
DROP TABLE `fan`;--> statement-breakpoint
ALTER TABLE `__new_fan` RENAME TO `fan`;--> statement-breakpoint
CREATE INDEX `fan_band_created_idx` ON `fan` (`band_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `__new_instrument` (
	`id` text PRIMARY KEY NOT NULL,
	`band_id` text NOT NULL,
	`name` text NOT NULL,
	`key` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`band_id`) REFERENCES `band`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_instrument`("id", "band_id", "name", "key", "created_at") SELECT "id", "band_id", "name", "key", "created_at" FROM `instrument`;--> statement-breakpoint
DROP TABLE `instrument`;--> statement-breakpoint
ALTER TABLE `__new_instrument` RENAME TO `instrument`;--> statement-breakpoint
CREATE INDEX `instrument_band_idx` ON `instrument` (`band_id`);--> statement-breakpoint
CREATE TABLE `__new_regular_event` (
	`id` text PRIMARY KEY NOT NULL,
	`band_id` text NOT NULL,
	`name` text NOT NULL,
	`schedule` text NOT NULL,
	`location` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`band_id`) REFERENCES `band`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_regular_event`("id", "band_id", "name", "schedule", "location", "created_at") SELECT "id", "band_id", "name", "schedule", "location", "created_at" FROM `regular_event`;--> statement-breakpoint
DROP TABLE `regular_event`;--> statement-breakpoint
ALTER TABLE `__new_regular_event` RENAME TO `regular_event`;--> statement-breakpoint
CREATE INDEX `regular_event_band_idx` ON `regular_event` (`band_id`);--> statement-breakpoint
CREATE TABLE `__new_sample` (
	`id` text PRIMARY KEY NOT NULL,
	`band_id` text NOT NULL,
	`instrument_id` text NOT NULL,
	`kind` text DEFAULT 'riff' NOT NULL,
	`name` text NOT NULL,
	`r2_key` text NOT NULL,
	`duration_ms` integer NOT NULL,
	`note` text,
	`chord` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`band_id`) REFERENCES `band`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`instrument_id`) REFERENCES `instrument`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_sample`("id", "band_id", "instrument_id", "kind", "name", "r2_key", "duration_ms", "note", "chord", "created_at") SELECT "id", "band_id", "instrument_id", "kind", "name", "r2_key", "duration_ms", "note", "chord", "created_at" FROM `sample`;--> statement-breakpoint
DROP TABLE `sample`;--> statement-breakpoint
ALTER TABLE `__new_sample` RENAME TO `sample`;--> statement-breakpoint
CREATE INDEX `sample_band_idx` ON `sample` (`band_id`);--> statement-breakpoint
CREATE INDEX `sample_instrument_idx` ON `sample` (`instrument_id`);--> statement-breakpoint
CREATE TABLE `__new_song` (
	`id` text PRIMARY KEY NOT NULL,
	`band_id` text NOT NULL,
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
	FOREIGN KEY (`band_id`) REFERENCES `band`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_song`("id", "band_id", "title", "artist", "key", "capo", "bpm", "beats_per_bar", "bars_per_row", "type", "youtube_url", "spotify_url", "recording_url", "is_public", "tags", "lyrics", "piano_voicings", "meaning", "created_at", "updated_at") SELECT "id", "band_id", "title", "artist", "key", "capo", "bpm", "beats_per_bar", "bars_per_row", "type", "youtube_url", "spotify_url", "recording_url", "is_public", "tags", "lyrics", "piano_voicings", "meaning", "created_at", "updated_at" FROM `song`;--> statement-breakpoint
DROP TABLE `song`;--> statement-breakpoint
ALTER TABLE `__new_song` RENAME TO `song`;--> statement-breakpoint
CREATE INDEX `song_band_title_idx` ON `song` (`band_id`,`title`);--> statement-breakpoint
CREATE TABLE `__new_song_media` (
	`id` text PRIMARY KEY NOT NULL,
	`band_id` text NOT NULL,
	`song_id` text NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`r2_key` text NOT NULL,
	`content_type` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`band_id`) REFERENCES `band`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`song_id`) REFERENCES `song`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_song_media`("id", "band_id", "song_id", "kind", "name", "r2_key", "content_type", "size_bytes", "created_at") SELECT "id", "band_id", "song_id", "kind", "name", "r2_key", "content_type", "size_bytes", "created_at" FROM `song_media`;--> statement-breakpoint
DROP TABLE `song_media`;--> statement-breakpoint
ALTER TABLE `__new_song_media` RENAME TO `song_media`;--> statement-breakpoint
CREATE INDEX `song_media_song_idx` ON `song_media` (`song_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `__new_song_tag` (
	`id` text PRIMARY KEY NOT NULL,
	`band_id` text NOT NULL,
	`name` text NOT NULL,
	`color` text DEFAULT 'gray' NOT NULL,
	`icon` text DEFAULT 'tag' NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`band_id`) REFERENCES `band`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_song_tag`("id", "band_id", "name", "color", "icon", "created_at") SELECT "id", "band_id", "name", "color", "icon", "created_at" FROM `song_tag`;--> statement-breakpoint
DROP TABLE `song_tag`;--> statement-breakpoint
ALTER TABLE `__new_song_tag` RENAME TO `song_tag`;--> statement-breakpoint
CREATE UNIQUE INDEX `song_tag_band_name_idx` ON `song_tag` (`band_id`,`name`);--> statement-breakpoint
CREATE TABLE `__new_subscriber` (
	`id` text PRIMARY KEY NOT NULL,
	`band_id` text NOT NULL,
	`name` text,
	`email` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`band_id`) REFERENCES `band`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_subscriber`("id", "band_id", "name", "email", "created_at") SELECT "id", "band_id", "name", "email", "created_at" FROM `subscriber`;--> statement-breakpoint
DROP TABLE `subscriber`;--> statement-breakpoint
ALTER TABLE `__new_subscriber` RENAME TO `subscriber`;--> statement-breakpoint
CREATE UNIQUE INDEX `subscriber_band_email_uniq` ON `subscriber` (`band_id`,`email`);--> statement-breakpoint
CREATE TABLE `__new_song_suggestion` (
	`id` text PRIMARY KEY NOT NULL,
	`band_id` text NOT NULL,
	`name` text NOT NULL,
	`link` text,
	`notes` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`band_id`) REFERENCES `band`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_song_suggestion`("id", "band_id", "name", "link", "notes", "created_at") SELECT "id", "band_id", "name", "link", "notes", "created_at" FROM `song_suggestion`;--> statement-breakpoint
DROP TABLE `song_suggestion`;--> statement-breakpoint
ALTER TABLE `__new_song_suggestion` RENAME TO `song_suggestion`;--> statement-breakpoint
DELETE FROM `event_song`;--> statement-breakpoint
INSERT INTO `event_song` SELECT * FROM `__keep_event_song`;--> statement-breakpoint
DELETE FROM `event_rsvp`;--> statement-breakpoint
INSERT INTO `event_rsvp` SELECT * FROM `__keep_event_rsvp`;--> statement-breakpoint
DELETE FROM `event_artist`;--> statement-breakpoint
INSERT INTO `event_artist` SELECT * FROM `__keep_event_artist`;--> statement-breakpoint
DELETE FROM `sample`;--> statement-breakpoint
INSERT INTO `sample`("id", "band_id", "instrument_id", "kind", "name", "r2_key", "duration_ms", "note", "chord", "created_at") SELECT "id", "band_id", "instrument_id", "kind", "name", "r2_key", "duration_ms", "note", "chord", "created_at" FROM `__keep_sample`;--> statement-breakpoint
DELETE FROM `song_media`;--> statement-breakpoint
INSERT INTO `song_media`("id", "band_id", "song_id", "kind", "name", "r2_key", "content_type", "size_bytes", "created_at") SELECT "id", "band_id", "song_id", "kind", "name", "r2_key", "content_type", "size_bytes", "created_at" FROM `__keep_song_media`;--> statement-breakpoint
DROP TABLE `__keep_event_song`;--> statement-breakpoint
DROP TABLE `__keep_event_rsvp`;--> statement-breakpoint
DROP TABLE `__keep_event_artist`;--> statement-breakpoint
DROP TABLE `__keep_sample`;--> statement-breakpoint
DROP TABLE `__keep_song_media`;
