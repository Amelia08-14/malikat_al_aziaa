-- AlterTable
ALTER TABLE `Payment` ADD COLUMN `stripeCheckoutSessionId` VARCHAR(191) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `Payment_stripeCheckoutSessionId_key` ON `Payment`(`stripeCheckoutSessionId`);

