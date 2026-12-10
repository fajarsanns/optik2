-- CreateTable
CREATE TABLE `Frame` (
    `id` VARCHAR(191) NOT NULL,
    `sku` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,
    `brand` VARCHAR(191) NOT NULL,
    `price` DECIMAL(10, 2) NOT NULL,
    `stock` INTEGER NOT NULL DEFAULT 0,
    `material` ENUM('ACETATE', 'TITANIUM', 'METAL', 'TR90', 'MIXED') NOT NULL,
    `frameStyle` ENUM('AVIATOR', 'WAYFARER', 'ROUND', 'CAT_EYE', 'RECTANGULAR', 'CLUBMASTER', 'RIMLESS') NOT NULL,
    `gender` ENUM('UNISEX', 'MEN', 'WOMEN', 'KIDS') NOT NULL DEFAULT 'UNISEX',
    `recommendedFaceShapes` JSON NOT NULL,
    `colors` JSON NOT NULL,
    `thumbnailUrl` VARCHAR(191) NOT NULL,
    `model3dUrl` VARCHAR(191) NOT NULL,
    `defaultScale` DOUBLE NOT NULL DEFAULT 1.0,
    `offsetX` DOUBLE NOT NULL DEFAULT 0.0,
    `offsetY` DOUBLE NOT NULL DEFAULT 0.0,
    `offsetZ` DOUBLE NOT NULL DEFAULT 0.0,
    `templeLength` DOUBLE NOT NULL DEFAULT 1.0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Frame_sku_key`(`sku`),
    UNIQUE INDEX `Frame_slug_key`(`slug`),
    INDEX `Frame_frameStyle_idx`(`frameStyle`),
    INDEX `Frame_isActive_idx`(`isActive`),
    INDEX `Frame_frameStyle_isActive_idx`(`frameStyle`, `isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FaceScanLog` (
    `id` VARCHAR(191) NOT NULL,
    `sessionId` VARCHAR(191) NOT NULL,
    `detectedFaceShape` ENUM('OVAL', 'ROUND', 'SQUARE', 'HEART', 'OBLONG') NOT NULL,
    `confidenceScore` DOUBLE NOT NULL,
    `faceMetrics` JSON NOT NULL,
    `triedFrameId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `FaceScanLog_sessionId_idx`(`sessionId`),
    INDEX `FaceScanLog_detectedFaceShape_idx`(`detectedFaceShape`),
    INDEX `FaceScanLog_triedFrameId_idx`(`triedFrameId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Order` (
    `id` VARCHAR(191) NOT NULL,
    `orderNumber` VARCHAR(191) NOT NULL,
    `customerName` VARCHAR(191) NOT NULL,
    `customerPhone` VARCHAR(191) NOT NULL,
    `customerEmail` VARCHAR(191) NOT NULL,
    `totalAmount` DECIMAL(12, 2) NOT NULL,
    `paymentStatus` ENUM('PENDING', 'PAID', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `lensOrderStatus` ENUM('FRAME_ONLY', 'WAITING_LENS', 'FITTING_PROCESS', 'READY_FOR_PICKUP', 'COMPLETED') NOT NULL DEFAULT 'WAITING_LENS',
    `prescriptionNote` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Order_orderNumber_key`(`orderNumber`),
    INDEX `Order_orderNumber_idx`(`orderNumber`),
    INDEX `Order_paymentStatus_idx`(`paymentStatus`),
    INDEX `Order_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OrderItem` (
    `id` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `frameId` VARCHAR(191) NOT NULL,
    `quantity` INTEGER NOT NULL DEFAULT 1,
    `unitPrice` DECIMAL(10, 2) NOT NULL,
    `lensType` VARCHAR(191) NOT NULL,

    INDEX `OrderItem_orderId_idx`(`orderId`),
    INDEX `OrderItem_frameId_idx`(`frameId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `FaceScanLog` ADD CONSTRAINT `FaceScanLog_triedFrameId_fkey` FOREIGN KEY (`triedFrameId`) REFERENCES `Frame`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_frameId_fkey` FOREIGN KEY (`frameId`) REFERENCES `Frame`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
