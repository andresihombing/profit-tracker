-- AlterTable
ALTER TABLE "Transaction"
ADD COLUMN "orderTime" TEXT,
ADD COLUMN "orderCode" TEXT,
ADD COLUMN "status" TEXT NOT NULL DEFAULT 'BELUM_SELESAI',
ADD COLUMN "brand" TEXT,
ADD COLUMN "outlet" TEXT,
ADD COLUMN "customerName" TEXT,
ADD COLUMN "whatsapp" TEXT,
ADD COLUMN "itemCount" INTEGER,
ADD COLUMN "completedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Transaction_userId_status_idx" ON "Transaction"("userId", "status");
