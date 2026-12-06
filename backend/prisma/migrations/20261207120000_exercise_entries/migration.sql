-- Allow several workouts per day (was one total per day).
ALTER TABLE "Exercise" DROP CONSTRAINT "Exercise_userId_date_key";

-- AlterTable
ALTER TABLE "Exercise" ADD COLUMN "durationMinutes" INTEGER;

-- CreateIndex
CREATE INDEX "Exercise_userId_date_idx" ON "Exercise"("userId", "date");
