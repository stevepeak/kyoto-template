CREATE TABLE `brand_guide` (
	`band_id` text PRIMARY KEY NOT NULL,
	`markdown` text NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`band_id`) REFERENCES `band`(`id`) ON UPDATE no action ON DELETE cascade
);
