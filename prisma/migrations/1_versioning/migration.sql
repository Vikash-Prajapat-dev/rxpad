-- AlterTable
ALTER TABLE "prescriptions" ADD COLUMN     "snapshot" JSONB,
ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
