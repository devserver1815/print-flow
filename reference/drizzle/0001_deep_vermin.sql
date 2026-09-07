CREATE TABLE `orderActivities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orderId` int NOT NULL,
	`actorUserId` int,
	`actorName` varchar(160),
	`department` enum('design','print','post_print','delivery'),
	`activityType` varchar(60) NOT NULL,
	`message` text NOT NULL,
	`fromDepartment` enum('design','print','post_print','delivery'),
	`toDepartment` enum('design','print','post_print','delivery'),
	`fromStatus` enum('open','started','completed'),
	`toStatus` enum('open','started','completed'),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `orderActivities_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `orderFiles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orderId` int NOT NULL,
	`fileName` varchar(220) NOT NULL,
	`fileKey` varchar(512) NOT NULL,
	`fileUrl` varchar(650) NOT NULL,
	`mimeType` varchar(140) NOT NULL,
	`fileSize` int NOT NULL,
	`category` enum('proof','source','reference') NOT NULL,
	`uploadedByUserId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `orderFiles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orderNumber` varchar(40) NOT NULL,
	`clientName` varchar(160) NOT NULL,
	`clientPhone` varchar(80),
	`clientEmail` varchar(320),
	`projectTitle` varchar(200) NOT NULL,
	`designDetails` text,
	`printMaterial` varchar(160),
	`size` varchar(120),
	`quantity` int NOT NULL,
	`finishing` text,
	`notes` text,
	`priority` enum('standard','rush','urgent') NOT NULL DEFAULT 'standard',
	`dueDate` timestamp,
	`currentDepartment` enum('design','print','post_print','delivery') NOT NULL DEFAULT 'design',
	`status` enum('open','started','completed') NOT NULL DEFAULT 'open',
	`assignedToUserId` int,
	`createdByUserId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `orders_id` PRIMARY KEY(`id`),
	CONSTRAINT `orders_orderNumber_unique` UNIQUE(`orderNumber`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('admin','design','print','post_print','delivery') NOT NULL DEFAULT 'design';--> statement-breakpoint
CREATE INDEX `order_activities_order_created_idx` ON `orderActivities` (`orderId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `order_files_order_created_idx` ON `orderFiles` (`orderId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `orders_department_status_idx` ON `orders` (`currentDepartment`,`status`);--> statement-breakpoint
CREATE INDEX `orders_assignee_idx` ON `orders` (`assignedToUserId`);