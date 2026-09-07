CREATE TABLE `customers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`companyName` varchar(180),
	`contactPerson` varchar(160) NOT NULL,
	`pan` varchar(64),
	`mobile` varchar(80),
	`email` varchar(320),
	`address` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `customers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `measurementUnits` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(100) NOT NULL,
	`abbreviation` varchar(24) NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `measurementUnits_id` PRIMARY KEY(`id`),
	CONSTRAINT `measurementUnits_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `workflowDepartments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(64) NOT NULL,
	`name` varchar(120) NOT NULL,
	`sortOrder` int NOT NULL DEFAULT 0,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workflowDepartments_id` PRIMARY KEY(`id`),
	CONSTRAINT `workflowDepartments_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
ALTER TABLE `orderActivities` MODIFY COLUMN `department` varchar(64);--> statement-breakpoint
ALTER TABLE `orderActivities` MODIFY COLUMN `fromDepartment` varchar(64);--> statement-breakpoint
ALTER TABLE `orderActivities` MODIFY COLUMN `toDepartment` varchar(64);--> statement-breakpoint
ALTER TABLE `orders` MODIFY COLUMN `currentDepartment` varchar(64) NOT NULL DEFAULT 'design';--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` varchar(64) NOT NULL DEFAULT 'design';--> statement-breakpoint
ALTER TABLE `orders` ADD `customerId` int;--> statement-breakpoint
ALTER TABLE `orders` ADD `measurementUnit` varchar(100);--> statement-breakpoint
ALTER TABLE `orders` ADD `preparedSize` varchar(160);--> statement-breakpoint
ALTER TABLE `orders` ADD `specialInstructions` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `productionItems` json;--> statement-breakpoint
ALTER TABLE `orders` ADD `extraProductionDetails` json;--> statement-breakpoint
CREATE INDEX `customers_company_idx` ON `customers` (`companyName`);--> statement-breakpoint
CREATE INDEX `customers_contact_idx` ON `customers` (`contactPerson`);--> statement-breakpoint
CREATE INDEX `customers_pan_idx` ON `customers` (`pan`);--> statement-breakpoint
CREATE INDEX `customers_mobile_idx` ON `customers` (`mobile`);--> statement-breakpoint
CREATE INDEX `measurement_units_active_sort_idx` ON `measurementUnits` (`isActive`,`sortOrder`);--> statement-breakpoint
CREATE INDEX `workflow_departments_active_sort_idx` ON `workflowDepartments` (`isActive`,`sortOrder`);--> statement-breakpoint
CREATE INDEX `orders_customer_idx` ON `orders` (`customerId`);