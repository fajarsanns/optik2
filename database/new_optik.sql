-- New Optik database for MySQL / XAMPP phpMyAdmin.
-- Import this file into phpMyAdmin to create the database, Prisma tables,
-- migration history, and the eight catalog frames used by prisma/seed.js.

CREATE DATABASE IF NOT EXISTS `new_optik`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE `new_optik`;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `Frame` (
  `id` VARCHAR(191) NOT NULL,
  `sku` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `slug` VARCHAR(191) NOT NULL,
  `description` TEXT NOT NULL,
  `brand` VARCHAR(191) NOT NULL,
  `price` DECIMAL(10,2) NOT NULL,
  `stock` INTEGER NOT NULL DEFAULT 0,
  `material` ENUM('ACETATE','TITANIUM','METAL','TR90','MIXED') NOT NULL,
  `frameStyle` ENUM('AVIATOR','WAYFARER','ROUND','CAT_EYE','RECTANGULAR','CLUBMASTER','RIMLESS') NOT NULL,
  `gender` ENUM('UNISEX','MEN','WOMEN','KIDS') NOT NULL DEFAULT 'UNISEX',
  `recommendedFaceShapes` JSON NOT NULL,
  `colors` JSON NOT NULL,
  `thumbnailUrl` VARCHAR(191) NOT NULL,
  `model3dUrl` VARCHAR(191) NOT NULL,
  `defaultScale` DOUBLE NOT NULL DEFAULT 1.0,
  `offsetX` DOUBLE NOT NULL DEFAULT 0.0,
  `offsetY` DOUBLE NOT NULL DEFAULT 0.0,
  `offsetZ` DOUBLE NOT NULL DEFAULT 0.0,
  `templeLength` DOUBLE NOT NULL DEFAULT 1.0,
  `isActive` BOOLEAN NOT NULL DEFAULT TRUE,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE KEY `Frame_sku_key` (`sku`),
  UNIQUE KEY `Frame_slug_key` (`slug`),
  KEY `Frame_frameStyle_idx` (`frameStyle`),
  KEY `Frame_isActive_idx` (`isActive`),
  KEY `Frame_frameStyle_isActive_idx` (`frameStyle`,`isActive`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `FaceScanLog` (
  `id` VARCHAR(191) NOT NULL,
  `sessionId` VARCHAR(191) NOT NULL,
  `detectedFaceShape` ENUM('OVAL','ROUND','SQUARE','HEART','OBLONG') NOT NULL,
  `confidenceScore` DOUBLE NOT NULL,
  `faceMetrics` JSON NOT NULL,
  `triedFrameId` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY `FaceScanLog_sessionId_idx` (`sessionId`),
  KEY `FaceScanLog_detectedFaceShape_idx` (`detectedFaceShape`),
  KEY `FaceScanLog_triedFrameId_idx` (`triedFrameId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Order` (
  `id` VARCHAR(191) NOT NULL,
  `orderNumber` VARCHAR(191) NOT NULL,
  `customerName` VARCHAR(191) NOT NULL,
  `customerPhone` VARCHAR(191) NOT NULL,
  `customerEmail` VARCHAR(191) NOT NULL,
  `totalAmount` DECIMAL(12,2) NOT NULL,
  `paymentStatus` ENUM('PENDING','PAID','FAILED','CANCELLED') NOT NULL DEFAULT 'PENDING',
  `lensOrderStatus` ENUM('FRAME_ONLY','WAITING_LENS','FITTING_PROCESS','READY_FOR_PICKUP','COMPLETED') NOT NULL DEFAULT 'WAITING_LENS',
  `prescriptionNote` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE KEY `Order_orderNumber_key` (`orderNumber`),
  KEY `Order_orderNumber_idx` (`orderNumber`),
  KEY `Order_paymentStatus_idx` (`paymentStatus`),
  KEY `Order_createdAt_idx` (`createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `OrderItem` (
  `id` VARCHAR(191) NOT NULL,
  `orderId` VARCHAR(191) NOT NULL,
  `frameId` VARCHAR(191) NOT NULL,
  `quantity` INTEGER NOT NULL DEFAULT 1,
  `unitPrice` DECIMAL(10,2) NOT NULL,
  `lensType` VARCHAR(191) NOT NULL,
  KEY `OrderItem_orderId_idx` (`orderId`),
  KEY `OrderItem_frameId_idx` (`frameId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `_prisma_migrations` (
  `id` VARCHAR(36) NOT NULL,
  `checksum` VARCHAR(64) NOT NULL,
  `finished_at` DATETIME(3) NULL,
  `migration_name` VARCHAR(255) NOT NULL,
  `logs` TEXT NULL,
  `rolled_back_at` DATETIME(3) NULL,
  `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `applied_steps_count` INTEGER UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `FaceScanLog`
  ADD CONSTRAINT `FaceScanLog_triedFrameId_fkey`
  FOREIGN KEY (`triedFrameId`) REFERENCES `Frame` (`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `OrderItem`
  ADD CONSTRAINT `OrderItem_orderId_fkey`
  FOREIGN KEY (`orderId`) REFERENCES `Order` (`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `OrderItem`
  ADD CONSTRAINT `OrderItem_frameId_fkey`
  FOREIGN KEY (`frameId`) REFERENCES `Frame` (`id`)
  ON DELETE RESTRICT ON UPDATE CASCADE;

SET FOREIGN_KEY_CHECKS = 1;

-- Mark the initial Prisma migration as applied, so `prisma migrate deploy`
-- will not try to create these tables again.
INSERT IGNORE INTO `_prisma_migrations`
  (`id`,`checksum`,`finished_at`,`migration_name`,`started_at`,`applied_steps_count`)
VALUES
  ('6f2b4e9c-0f28-49cb-a328-b188d98cb4e0',
   '682b3cab569c664635e05278a5327477ed5f796174dc8c3df0e05ec7f2005da6',
   CURRENT_TIMESTAMP(3), '20261208041407_init', CURRENT_TIMESTAMP(3), 7);

INSERT INTO `Frame` (
  `id`,`sku`,`name`,`slug`,`description`,`brand`,`price`,`stock`,`material`,`frameStyle`,`gender`,
  `recommendedFaceShapes`,`colors`,`thumbnailUrl`,`model3dUrl`,`defaultScale`,`offsetX`,`offsetY`,`offsetZ`,
  `templeLength`,`isActive`,`createdAt`,`updatedAt`
) VALUES
('frame_opt_pnt_001','OPT-PNT-001','Kejora Crown Panto','kejora-crown-panto','Siluet Crown Panto klasik Jepang berbahan Beta-Titanium ultra-ringan dengan nosepad ergonomis dan keseimbangan bobot presisi.','Kyoto Titanium',680000.00,24,'TITANIUM','WAYFARER','UNISEX',JSON_ARRAY('OVAL','HEART'),JSON_ARRAY(JSON_OBJECT('id','obsidian','name','Obsidian Ink','hex','#1D1D1F','rimHex','#2A2A2E','bridgeHex','#B8B8BF'),JSON_OBJECT('id','champagne','name','Warm Tortoise','hex','#6B4423','rimHex','#7C502B','bridgeHex','#D4AF37'),JSON_OBJECT('id','slate','name','Brushed Silver','hex','#8E8E93','rimHex','#A1A1A6','bridgeHex','#D1D1D6')),'/thumbnails/kejora-panto.png','/models/aviator-black.glb',1,0,0,0.02,1,TRUE,CURRENT_TIMESTAMP(3),CURRENT_TIMESTAMP(3)),
('frame_opt_rec_002','OPT-REC-002','Lumina Sculpt 02','lumina-sculpt-02','Bingkai persegi arsitektural dari Mazzucchelli Bio-Acetate dengan bevel halus yang mempertegas garis wajah bulat dan oval.','Architectural Acetate',540000.00,18,'ACETATE','RECTANGULAR','UNISEX',JSON_ARRAY('ROUND','OVAL'),JSON_ARRAY(JSON_OBJECT('id','espresso','name','Dark Espresso','hex','#2A1E17','rimHex','#38281F','bridgeHex','#38281F'),JSON_OBJECT('id','noir','name','Matte Noir','hex','#1C1C1E','rimHex','#2C2C2E','bridgeHex','#2C2C2E'),JSON_OBJECT('id','crystal-smoke','name','Smoke Quartz','hex','#767A82','rimHex','#8C9099','bridgeHex','#8C9099')),'/thumbnails/lumina-square.png','/models/rose-gold-rectangle.glb',1,0,0,0.02,1,TRUE,CURRENT_TIMESTAMP(3),CURRENT_TIMESTAMP(3)),
('frame_opt_rnd_003','OPT-RND-003','Halo Wire 47','halo-wire-47','Frame bulat minimalis berprofil kawat titanium tipis 1.4mm yang memperlembut sudut rahang tegas tanpa membebani pangkal hidung.','Featherlight Series',490000.00,30,'TITANIUM','ROUND','UNISEX',JSON_ARRAY('SQUARE','HEART'),JSON_ARRAY(JSON_OBJECT('id','titanium-grey','name','Space Titanium','hex','#3A3A3C','rimHex','#48484A','bridgeHex','#AEAEB2'),JSON_OBJECT('id','rose-gold','name','Champagne Gold','hex','#B99668','rimHex','#C7A67B','bridgeHex','#D7BC96'),JSON_OBJECT('id','midnight','name','Midnight Blue','hex','#1E2D40','rimHex','#293D57','bridgeHex','#94A3B8')),'/thumbnails/halo-round.png','/models/halo-wire-47.glb',1,0,0,0.02,1,TRUE,CURRENT_TIMESTAMP(3),CURRENT_TIMESTAMP(3)),
('frame_opt_cat_004','OPT-CAT-004','Solstice Contour','solstice-contour','Siluet Cat-Eye modern hasil polesan tangan yang mengangkat kontur tulang pipi pada wajah berbentuk hati, bulat, maupun oval.','Editorial Atelier',590000.00,15,'ACETATE','CAT_EYE','WOMEN',JSON_ARRAY('HEART','ROUND','OVAL'),JSON_ARRAY(JSON_OBJECT('id','havana','name','Amber Havana','hex','#784B2A','rimHex','#8D5933','bridgeHex','#8D5933'),JSON_OBJECT('id','ink','name','Obsidian Gloss','hex','#1D1D1F','rimHex','#2C2C2E','bridgeHex','#2C2C2E'),JSON_OBJECT('id','olive','name','Sage Mist','hex','#526056','rimHex','#627367','bridgeHex','#627367')),'/thumbnails/solstice-contour.png','/models/solstice-contour.glb',1,0,0,0.02,1,TRUE,CURRENT_TIMESTAMP(3),CURRENT_TIMESTAMP(3)),
('frame_opt_clb_005','OPT-CLB-005','Zenith Club 50','zenith-club-50','Perpaduan kap atas asetat ekspresif dengan rim bawah logam titanium, memberikan karakter intelektual yang seimbang.','Heritage Hybrid',720000.00,12,'MIXED','CLUBMASTER','UNISEX',JSON_ARRAY('OVAL','HEART'),JSON_ARRAY(JSON_OBJECT('id','noir-silver','name','Obsidian & Silver','hex','#1D1D1F','rimHex','#252528','bridgeHex','#C7C7CC'),JSON_OBJECT('id','walnut-gold','name','Walnut & Gold','hex','#5C3A21','rimHex','#6E4628','bridgeHex','#C9A86A')),'/thumbnails/zenith-browline.png','/models/zenith-club.glb',1,0,0,0.02,1,TRUE,CURRENT_TIMESTAMP(3),CURRENT_TIMESTAMP(3)),
('frame_opt_geo_006','OPT-GEO-006','Forma Geometric','forma-geometric','Geometri heksagonal kontemporer dari baja bedah tahan karat dengan sudut presisi untuk menyeimbangkan kontur wajah melengkung.','Spatial Minimal',450000.00,28,'METAL','RECTANGULAR','UNISEX',JSON_ARRAY('ROUND','OVAL'),JSON_ARRAY(JSON_OBJECT('id','graphite','name','Graphite Matte','hex','#2C2C2E','rimHex','#3A3A3C','bridgeHex','#8E8E93'),JSON_OBJECT('id','silver','name','Raw Silver','hex','#8E8E93','rimHex','#AEAEB2','bridgeHex','#C7C7CC'),JSON_OBJECT('id','bronze','name','Aged Bronze','hex','#7A5C43','rimHex','#8F6D51','bridgeHex','#B08D6E')),'/thumbnails/forma-geometric.png','/models/aviator-black.glb',0.99,0,0,0.018,0.99,TRUE,CURRENT_TIMESTAMP(3),CURRENT_TIMESTAMP(3)),
('frame_opt_avt_007','OPT-AVT-007','Aero Double-Bridge','aero-double-bridge','Siluet Aviator palang ganda berbahan Aerospace Grade Titanium dengan distribusi tekanan merata dari pangkal hidung hingga telinga.','Precision Flight',750000.00,16,'TITANIUM','AVIATOR','MEN',JSON_ARRAY('SQUARE','OVAL'),JSON_ARRAY(JSON_OBJECT('id','gunmetal','name','Gunmetal Grey','hex','#48484A','rimHex','#575759','bridgeHex','#AEAEB2'),JSON_OBJECT('id','obsidian-jet','name','Jet Black','hex','#1D1D1F','rimHex','#2C2C2E','bridgeHex','#636366'),JSON_OBJECT('id','sand-gold','name','Sand Gold','hex','#B59A6D','rimHex','#C8AC7D','bridgeHex','#DEC499')),'/thumbnails/aviator.png','/models/gold-black-double-bridge.glb',1,0,0,0.02,1,TRUE,CURRENT_TIMESTAMP(3),CURRENT_TIMESTAMP(3)),
('frame_opt_rml_008','OPT-RML-008','Pure Air Rimless','pure-air-rimless','Konstruksi tanpa bingkai (rimless) berbobot 9.6 gram dengan pin pengunci titanium murni untuk tampilan transparan nyaris tak terasa.','Zero-Gravity',640000.00,20,'TITANIUM','RIMLESS','UNISEX',JSON_ARRAY('SQUARE','HEART','ROUND'),JSON_ARRAY(JSON_OBJECT('id','platinum','name','Liquid Silver','hex','#98989D','rimHex','#AEAEB2','bridgeHex','#D1D1D6'),JSON_OBJECT('id','charcoal','name','Obsidian Pin','hex','#2C2C2E','rimHex','#3A3A3C','bridgeHex','#636366')),'/thumbnails/pure-air-oval.png','/models/pure-air-rimless.glb',1,0,0,0.02,1,TRUE,CURRENT_TIMESTAMP(3),CURRENT_TIMESTAMP(3));
