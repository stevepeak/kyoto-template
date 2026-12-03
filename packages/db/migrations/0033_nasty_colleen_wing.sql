CREATE TABLE `brand_asset` (
	`id` text PRIMARY KEY NOT NULL,
	`band_id` text NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`url` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`band_id`) REFERENCES `band`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `brand_asset_band_idx` ON `brand_asset` (`band_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `brand_asset_url_idx` ON `brand_asset` (`url`);--> statement-breakpoint
CREATE TABLE `brand_color` (
	`id` text PRIMARY KEY NOT NULL,
	`band_id` text NOT NULL,
	`hex` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`band_id`) REFERENCES `band`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `brand_color_band_idx` ON `brand_color` (`band_id`,`created_at`);