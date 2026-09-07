CREATE TABLE `orderTypes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(80) NOT NULL,
	`name` varchar(160) NOT NULL,
	`nature` varchar(120) NOT NULL,
	`formKey` varchar(80) NOT NULL DEFAULT 'print',
	`formSchema` json NOT NULL,
	`workflowTemplateId` int NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`isDefault` boolean NOT NULL DEFAULT false,
	`archivedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `orderTypes_id` PRIMARY KEY(`id`),
	CONSTRAINT `orderTypes_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `workflowTemplateSteps` (
	`id` int AUTO_INCREMENT NOT NULL,
	`workflowTemplateId` int NOT NULL,
	`departmentId` int NOT NULL,
	`sortOrder` int NOT NULL DEFAULT 10,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workflowTemplateSteps_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workflowTemplates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(80) NOT NULL,
	`name` varchar(160) NOT NULL,
	`description` text,
	`isActive` boolean NOT NULL DEFAULT true,
	`isDefault` boolean NOT NULL DEFAULT false,
	`archivedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workflowTemplates_id` PRIMARY KEY(`id`),
	CONSTRAINT `workflowTemplates_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
ALTER TABLE `orders` ADD `orderTypeId` int;--> statement-breakpoint
ALTER TABLE `orders` ADD `workflowTemplateId` int;--> statement-breakpoint
CREATE INDEX `order_types_active_sort_idx` ON `orderTypes` (`isActive`,`name`);--> statement-breakpoint
CREATE INDEX `workflow_template_steps_flow_sort_idx` ON `workflowTemplateSteps` (`workflowTemplateId`,`sortOrder`);--> statement-breakpoint
CREATE INDEX `workflow_templates_active_idx` ON `workflowTemplates` (`isActive`);--> statement-breakpoint
CREATE INDEX `orders_type_idx` ON `orders` (`orderTypeId`);--> statement-breakpoint
CREATE INDEX `orders_workflow_template_idx` ON `orders` (`workflowTemplateId`);