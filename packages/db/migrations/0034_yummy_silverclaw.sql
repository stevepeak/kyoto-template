CREATE TABLE `event_flyer` (
	`event_id` text NOT NULL,
	`size` text NOT NULL,
	`design` text NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`event_id`, `size`),
	FOREIGN KEY (`event_id`) REFERENCES `event`(`id`) ON UPDATE no action ON DELETE cascade
);
