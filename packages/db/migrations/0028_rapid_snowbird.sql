CREATE TABLE `event_rsvp` (
	`event_id` text NOT NULL,
	`fan_id` text NOT NULL,
	`guests` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`event_id`, `fan_id`),
	FOREIGN KEY (`event_id`) REFERENCES `event`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`fan_id`) REFERENCES `fan`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `event_rsvp_fan_idx` ON `event_rsvp` (`fan_id`);--> statement-breakpoint
ALTER TABLE `event` ADD `is_live` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `event` ADD `show_songs` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `event` ADD `is_rsvp_open` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `event` ADD `show_rsvp_count` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `event` ADD `share_title` text;--> statement-breakpoint
ALTER TABLE `event` ADD `share_description` text;--> statement-breakpoint
ALTER TABLE `event` ADD `share_image` text DEFAULT 'cover' NOT NULL;