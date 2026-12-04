-- AlterTable
ALTER TABLE "Request" ADD COLUMN     "preferredMasterId" TEXT;

-- AddForeignKey
ALTER TABLE "Request" ADD CONSTRAINT "Request_preferredMasterId_fkey" FOREIGN KEY ("preferredMasterId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

