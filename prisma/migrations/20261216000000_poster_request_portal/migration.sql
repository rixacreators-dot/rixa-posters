-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'NEED_MORE_INFO', 'IN_DESIGN', 'REVISION_REQUESTED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "RequestForType" AS ENUM ('INDIVIDUAL_STAFF', 'DEPARTMENT', 'STUDENT', 'STUDENT_GROUP_CLUB', 'COLLEGE_INSTITUTION');

-- CreateEnum
CREATE TYPE "AttachmentCategory" AS ENUM ('STUDENT_PHOTO', 'STAFF_PHOTO', 'CHIEF_GUEST_PHOTO', 'LOGO', 'DEPARTMENT_LOGO', 'COLLEGE_LOGO', 'SIGNATURE', 'SUPPORTING_DOCUMENT', 'REFERENCE_IMAGE', 'OTHER');

-- DropForeignKey
ALTER TABLE "DesignHistory" DROP CONSTRAINT "DesignHistory_departmentId_fkey";

-- DropForeignKey
ALTER TABLE "DesignHistory" DROP CONSTRAINT "DesignHistory_posterId_fkey";

-- DropForeignKey
ALTER TABLE "DesignHistory" DROP CONSTRAINT "DesignHistory_schoolId_fkey";

-- DropForeignKey
ALTER TABLE "DesignHistory" DROP CONSTRAINT "DesignHistory_templateId_fkey";

-- DropForeignKey
ALTER TABLE "Poster" DROP CONSTRAINT "Poster_audienceCategoryId_fkey";

-- DropForeignKey
ALTER TABLE "Poster" DROP CONSTRAINT "Poster_departmentId_fkey";

-- DropForeignKey
ALTER TABLE "Poster" DROP CONSTRAINT "Poster_ownerId_fkey";

-- DropForeignKey
ALTER TABLE "Poster" DROP CONSTRAINT "Poster_purposeId_fkey";

-- DropForeignKey
ALTER TABLE "Poster" DROP CONSTRAINT "Poster_schoolId_fkey";

-- DropForeignKey
ALTER TABLE "Poster" DROP CONSTRAINT "Poster_templateId_fkey";

-- DropForeignKey
ALTER TABLE "PosterPurpose" DROP CONSTRAINT "PosterPurpose_audienceCategoryId_fkey";

-- DropForeignKey
ALTER TABLE "PosterTemplate" DROP CONSTRAINT "PosterTemplate_audienceCategoryId_fkey";

-- DropForeignKey
ALTER TABLE "PosterTemplate" DROP CONSTRAINT "PosterTemplate_createdById_fkey";

-- DropForeignKey
ALTER TABLE "PosterTemplate" DROP CONSTRAINT "PosterTemplate_purposeId_fkey";

-- DropForeignKey
ALTER TABLE "PosterVersion" DROP CONSTRAINT "PosterVersion_createdById_fkey";

-- DropForeignKey
ALTER TABLE "PosterVersion" DROP CONSTRAINT "PosterVersion_posterId_fkey";

-- DropForeignKey
ALTER TABLE "UploadedAsset" DROP CONSTRAINT "UploadedAsset_ownerId_fkey";

-- DropForeignKey
ALTER TABLE "UploadedAsset" DROP CONSTRAINT "UploadedAsset_posterId_fkey";

-- AlterTable
ALTER TABLE "Department" DROP COLUMN "logoUrl";

-- AlterTable
ALTER TABLE "User" DROP COLUMN "passwordHash",
ADD COLUMN     "authProvider" TEXT NOT NULL DEFAULT 'microsoft-entra-id',
ADD COLUMN     "designation" TEXT,
ADD COLUMN     "isRixaDesigner" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "microsoftOid" TEXT,
ADD COLUMN     "phone" TEXT;

-- DropTable
DROP TABLE "AudienceCategory";

-- DropTable
DROP TABLE "BrandingConfiguration";

-- DropTable
DROP TABLE "DesignHistory";

-- DropTable
DROP TABLE "Poster";

-- DropTable
DROP TABLE "PosterPurpose";

-- DropTable
DROP TABLE "PosterTemplate";

-- DropTable
DROP TABLE "PosterVersion";

-- DropTable
DROP TABLE "UploadedAsset";

-- DropEnum
DROP TYPE "AssetType";

-- DropEnum
DROP TYPE "PosterStatus";

-- CreateTable
CREATE TABLE "RequestCounter" (
    "year" INTEGER NOT NULL,
    "lastSeq" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "RequestCounter_pkey" PRIMARY KEY ("year")
);

-- CreateTable
CREATE TABLE "PosterRequest" (
    "id" TEXT NOT NULL,
    "requestNumber" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "assignedDesignerId" TEXT,
    "schoolId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "requestingFor" "RequestForType" NOT NULL,
    "targetName" TEXT,
    "targetContact" TEXT,
    "category" TEXT NOT NULL,
    "categorySlug" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "purposeSlug" TEXT NOT NULL,
    "customPurpose" TEXT,
    "posterTitle" TEXT NOT NULL,
    "eventName" TEXT,
    "mainHeading" TEXT,
    "description" TEXT,
    "eventDate" TIMESTAMP(3),
    "startTime" TEXT,
    "endTime" TEXT,
    "venue" TEXT,
    "contactNumber" TEXT,
    "registrationLink" TEXT,
    "otherImportantInfo" TEXT,
    "guestsData" JSONB NOT NULL DEFAULT '[]',
    "coordinatorsData" JSONB NOT NULL DEFAULT '[]',
    "extraDetails" JSONB NOT NULL DEFAULT '{}',
    "additionalInstructions" TEXT,
    "status" "RequestStatus" NOT NULL DEFAULT 'SUBMITTED',
    "currentDeliverableVersion" INTEGER NOT NULL DEFAULT 0,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PosterRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequestAttachment" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "category" "AttachmentCategory" NOT NULL DEFAULT 'OTHER',
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "storageProvider" TEXT NOT NULL DEFAULT 'cloudinary',
    "storageKey" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL DEFAULT 'image',
    "deliveryType" TEXT NOT NULL DEFAULT 'authenticated',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RequestAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequestStatusHistory" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "actorId" TEXT,
    "eventType" TEXT NOT NULL,
    "fromStatus" "RequestStatus",
    "toStatus" "RequestStatus",
    "title" TEXT NOT NULL,
    "description" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RequestStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequestMessage" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "messageType" TEXT NOT NULL DEFAULT 'NOTE',
    "isInternal" BOOLEAN NOT NULL DEFAULT false,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RequestMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RevisionRequest" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "deliverableVersion" INTEGER,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RevisionRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PosterDeliverable" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "versionLabel" TEXT,
    "uploadedById" TEXT NOT NULL,
    "deliveryMessage" TEXT,
    "isLatest" BOOLEAN NOT NULL DEFAULT true,
    "revisionRequestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PosterDeliverable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliverableFile" (
    "id" TEXT NOT NULL,
    "deliverableId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileFormat" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "storageProvider" TEXT NOT NULL DEFAULT 'cloudinary',
    "storageKey" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL DEFAULT 'image',
    "deliveryType" TEXT NOT NULL DEFAULT 'authenticated',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeliverableFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PosterRequest_requestNumber_key" ON "PosterRequest"("requestNumber");

-- CreateIndex
CREATE INDEX "PosterRequest_requesterId_submittedAt_idx" ON "PosterRequest"("requesterId", "submittedAt");

-- CreateIndex
CREATE INDEX "PosterRequest_assignedDesignerId_status_idx" ON "PosterRequest"("assignedDesignerId", "status");

-- CreateIndex
CREATE INDEX "PosterRequest_schoolId_departmentId_idx" ON "PosterRequest"("schoolId", "departmentId");

-- CreateIndex
CREATE INDEX "PosterRequest_status_submittedAt_idx" ON "PosterRequest"("status", "submittedAt");

-- CreateIndex
CREATE INDEX "PosterRequest_categorySlug_idx" ON "PosterRequest"("categorySlug");

-- CreateIndex
CREATE INDEX "PosterRequest_eventDate_idx" ON "PosterRequest"("eventDate");

-- CreateIndex
CREATE INDEX "RequestAttachment_requestId_createdAt_idx" ON "RequestAttachment"("requestId", "createdAt");

-- CreateIndex
CREATE INDEX "RequestAttachment_uploadedById_idx" ON "RequestAttachment"("uploadedById");

-- CreateIndex
CREATE INDEX "RequestAttachment_category_idx" ON "RequestAttachment"("category");

-- CreateIndex
CREATE INDEX "RequestStatusHistory_requestId_createdAt_idx" ON "RequestStatusHistory"("requestId", "createdAt");

-- CreateIndex
CREATE INDEX "RequestMessage_requestId_createdAt_idx" ON "RequestMessage"("requestId", "createdAt");

-- CreateIndex
CREATE INDEX "RequestMessage_isInternal_idx" ON "RequestMessage"("isInternal");

-- CreateIndex
CREATE INDEX "RevisionRequest_requestId_createdAt_idx" ON "RevisionRequest"("requestId", "createdAt");

-- CreateIndex
CREATE INDEX "PosterDeliverable_requestId_isLatest_idx" ON "PosterDeliverable"("requestId", "isLatest");

-- CreateIndex
CREATE UNIQUE INDEX "PosterDeliverable_requestId_versionNumber_key" ON "PosterDeliverable"("requestId", "versionNumber");

-- CreateIndex
CREATE INDEX "DeliverableFile_deliverableId_idx" ON "DeliverableFile"("deliverableId");

-- CreateIndex
CREATE UNIQUE INDEX "User_microsoftOid_key" ON "User"("microsoftOid");

-- CreateIndex
CREATE INDEX "User_isRixaDesigner_idx" ON "User"("isRixaDesigner");

-- AddForeignKey
ALTER TABLE "PosterRequest" ADD CONSTRAINT "PosterRequest_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PosterRequest" ADD CONSTRAINT "PosterRequest_assignedDesignerId_fkey" FOREIGN KEY ("assignedDesignerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PosterRequest" ADD CONSTRAINT "PosterRequest_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PosterRequest" ADD CONSTRAINT "PosterRequest_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestAttachment" ADD CONSTRAINT "RequestAttachment_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "PosterRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestAttachment" ADD CONSTRAINT "RequestAttachment_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestStatusHistory" ADD CONSTRAINT "RequestStatusHistory_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "PosterRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestStatusHistory" ADD CONSTRAINT "RequestStatusHistory_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestMessage" ADD CONSTRAINT "RequestMessage_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "PosterRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestMessage" ADD CONSTRAINT "RequestMessage_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RevisionRequest" ADD CONSTRAINT "RevisionRequest_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "PosterRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RevisionRequest" ADD CONSTRAINT "RevisionRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PosterDeliverable" ADD CONSTRAINT "PosterDeliverable_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "PosterRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PosterDeliverable" ADD CONSTRAINT "PosterDeliverable_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PosterDeliverable" ADD CONSTRAINT "PosterDeliverable_revisionRequestId_fkey" FOREIGN KEY ("revisionRequestId") REFERENCES "RevisionRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliverableFile" ADD CONSTRAINT "DeliverableFile_deliverableId_fkey" FOREIGN KEY ("deliverableId") REFERENCES "PosterDeliverable"("id") ON DELETE CASCADE ON UPDATE CASCADE;

