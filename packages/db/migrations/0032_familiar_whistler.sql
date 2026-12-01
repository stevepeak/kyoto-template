CREATE TABLE `event_asset_image` (
	`event_id` text NOT NULL,
	`kind` text NOT NULL,
	`url` text NOT NULL,
	PRIMARY KEY(`event_id`, `kind`),
	FOREIGN KEY (`event_id`) REFERENCES `event`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `event_asset_image_url_idx` ON `event_asset_image` (`url`);--> statement-breakpoint
ALTER TABLE `event` ADD `asset_crops` text DEFAULT '{}' NOT NULL;