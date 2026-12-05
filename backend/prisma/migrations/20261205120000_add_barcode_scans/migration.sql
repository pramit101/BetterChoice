-- CreateTable
CREATE TABLE "BarcodeScan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BarcodeScan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BarcodeScan_userId_idx" ON "BarcodeScan"("userId");

-- AddForeignKey
ALTER TABLE "BarcodeScan" ADD CONSTRAINT "BarcodeScan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
