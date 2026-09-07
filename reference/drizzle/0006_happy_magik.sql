ALTER TABLE `orders` ADD `trackingCode` varchar(48) NULL;
UPDATE `orders` SET `trackingCode` = CONCAT('TRK-', UPPER(SUBSTRING(REPLACE(UUID(), '-', ''), 1, 20))) WHERE `trackingCode` IS NULL;
ALTER TABLE `orders` MODIFY `trackingCode` varchar(48) NOT NULL;
ALTER TABLE `orders` ADD CONSTRAINT `orders_trackingCode_unique` UNIQUE(`trackingCode`);
