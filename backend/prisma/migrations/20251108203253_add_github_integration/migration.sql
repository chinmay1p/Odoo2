-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "githubAutoCreateIssues" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "githubDefaultLabels" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "githubDefaultMilestone" TEXT,
ADD COLUMN     "githubRepoName" TEXT,
ADD COLUMN     "githubRepoOwner" TEXT;

-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "githubIssueLabels" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "githubIssueMilestone" TEXT,
ADD COLUMN     "githubIssueNumber" INTEGER,
ADD COLUMN     "githubIssueUrl" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "githubUsername" TEXT;

-- CreateIndex
CREATE INDEX "Task_githubIssueNumber_idx" ON "Task"("githubIssueNumber");
