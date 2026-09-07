CREATE TABLE `productionMachines` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `productionMachines_id` PRIMARY KEY(`id`),
	CONSTRAINT `productionMachines_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
ALTER TABLE `orders` ADD `machineId` int;--> statement-breakpoint
ALTER TABLE `orders` ADD `orderDate` timestamp DEFAULT (now()) NOT NULL;--> statement-breakpoint
CREATE INDEX `production_machines_active_name_idx` ON `productionMachines` (`isActive`,`name`);--> statement-breakpoint
CREATE INDEX `orders_machine_idx` ON `orders` (`machineId`);