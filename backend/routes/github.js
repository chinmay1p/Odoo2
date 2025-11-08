import express from 'express';
import { getPrisma } from '../utils/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  parseRepoString,
  validateRepository,
  getRepositoryLabels,
  getRepositoryMilestones,
  checkCollaborator,
  getGitHubUser,
} from '../utils/github.js';

const router = express.Router();

router.use(requireAuth);

/**
 * Link a GitHub repository to a project
 * POST /api/github/projects/:projectId/repo
 * Body: { repo: "owner/repo" or "https://github.com/owner/repo", autoCreateIssues: boolean, defaultLabels: string[], defaultMilestone: string }
 */
router.post('/projects/:projectId/repo', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  try {
    const prisma = await getPrisma();
    const { projectId } = req.params;
    const { repo, autoCreateIssues = false, defaultLabels = [], defaultMilestone = null } = req.body;

    if (!repo) {
      return res.status(400).json({ error: 'Repository is required' });
    }

    // Parse repository string
    const repoInfo = parseRepoString(repo);
    if (!repoInfo) {
      return res.status(400).json({
        error: 'Invalid repository format. Use "owner/repo" or "https://github.com/owner/repo"',
      });
    }

    // Validate repository exists and is accessible
    const validation = await validateRepository(repoInfo.owner, repoInfo.repo);
    if (!validation.valid) {
      return res.status(400).json({
        error: `Repository validation failed: ${validation.error}`,
      });
    }

    // Update project with GitHub repository information
    const project = await prisma.project.update({
      where: { id: projectId },
      data: {
        githubRepoOwner: repoInfo.owner,
        githubRepoName: repoInfo.repo,
        githubAutoCreateIssues: autoCreateIssues,
        githubDefaultLabels: defaultLabels,
        githubDefaultMilestone: defaultMilestone,
      },
      include: {
        manager: { select: { id: true, name: true, email: true } },
      },
    });

    res.json({
      success: true,
      project: {
        id: project.id,
        title: project.title,
        githubRepoOwner: project.githubRepoOwner,
        githubRepoName: project.githubRepoName,
        githubAutoCreateIssues: project.githubAutoCreateIssues,
        githubDefaultLabels: project.githubDefaultLabels,
        githubDefaultMilestone: project.githubDefaultMilestone,
      },
    });
  } catch (error) {
    console.error('Error linking GitHub repository:', error);
    res.status(500).json({ error: error.message || 'Failed to link GitHub repository' });
  }
});

/**
 * Unlink GitHub repository from a project
 * DELETE /api/github/projects/:projectId/repo
 */
router.delete('/projects/:projectId/repo', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  try {
    const prisma = await getPrisma();
    const { projectId } = req.params;

    const project = await prisma.project.update({
      where: { id: projectId },
      data: {
        githubRepoOwner: null,
        githubRepoName: null,
        githubAutoCreateIssues: false,
        githubDefaultLabels: [],
        githubDefaultMilestone: null,
      },
    });

    res.json({
      success: true,
      message: 'GitHub repository unlinked successfully',
    });
  } catch (error) {
    console.error('Error unlinking GitHub repository:', error);
    res.status(500).json({ error: error.message || 'Failed to unlink GitHub repository' });
  }
});

/**
 * Update GitHub repository settings for a project
 * PATCH /api/github/projects/:projectId/repo
 */
router.patch('/projects/:projectId/repo', requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  try {
    const prisma = await getPrisma();
    const { projectId } = req.params;
    const { autoCreateIssues, defaultLabels, defaultMilestone } = req.body;

    const updateData = {};
    if (autoCreateIssues !== undefined) updateData.githubAutoCreateIssues = autoCreateIssues;
    if (defaultLabels !== undefined) updateData.githubDefaultLabels = defaultLabels;
    if (defaultMilestone !== undefined) updateData.githubDefaultMilestone = defaultMilestone;

    const project = await prisma.project.update({
      where: { id: projectId },
      data: updateData,
    });

    res.json({
      success: true,
      project: {
        id: project.id,
        title: project.title,
        githubRepoOwner: project.githubRepoOwner,
        githubRepoName: project.githubRepoName,
        githubAutoCreateIssues: project.githubAutoCreateIssues,
        githubDefaultLabels: project.githubDefaultLabels,
        githubDefaultMilestone: project.githubDefaultMilestone,
      },
    });
  } catch (error) {
    console.error('Error updating GitHub repository settings:', error);
    res.status(500).json({ error: error.message || 'Failed to update GitHub repository settings' });
  }
});

/**
 * Get repository labels
 * GET /api/github/projects/:projectId/labels
 */
router.get('/projects/:projectId/labels', requireAuth, async (req, res) => {
  try {
    const prisma = await getPrisma();
    const { projectId } = req.params;

    const project = await prisma.project.findUnique({
      where: { id: projectId },
    });

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    if (!project.githubRepoOwner || !project.githubRepoName) {
      return res.status(400).json({ error: 'Project is not linked to a GitHub repository' });
    }

    const result = await getRepositoryLabels(project.githubRepoOwner, project.githubRepoName);

    if (!result.success) {
      return res.status(500).json({ error: result.error });
    }

    res.json({
      success: true,
      labels: result.labels,
    });
  } catch (error) {
    console.error('Error getting repository labels:', error);
    res.status(500).json({ error: error.message || 'Failed to get repository labels' });
  }
});

/**
 * Get repository milestones
 * GET /api/github/projects/:projectId/milestones
 */
router.get('/projects/:projectId/milestones', requireAuth, async (req, res) => {
  try {
    const prisma = await getPrisma();
    const { projectId } = req.params;

    const project = await prisma.project.findUnique({
      where: { id: projectId },
    });

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    if (!project.githubRepoOwner || !project.githubRepoName) {
      return res.status(400).json({ error: 'Project is not linked to a GitHub repository' });
    }

    const result = await getRepositoryMilestones(project.githubRepoOwner, project.githubRepoName);

    if (!result.success) {
      return res.status(500).json({ error: result.error });
    }

    res.json({
      success: true,
      milestones: result.milestones,
    });
  } catch (error) {
    console.error('Error getting repository milestones:', error);
    res.status(500).json({ error: error.message || 'Failed to get repository milestones' });
  }
});

/**
 * Set GitHub username for a user
 * PATCH /api/github/users/:userId/github-username
 */
router.patch('/users/:userId/github-username', requireAuth, async (req, res) => {
  try {
    const prisma = await getPrisma();
    const { userId } = req.params;
    const { githubUsername } = req.body;

    // Users can only update their own GitHub username unless they're admin/manager
    if (req.user.id !== userId && !['ADMIN', 'MANAGER'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Validate GitHub username if provided
    if (githubUsername) {
      const githubUserResult = await getGitHubUser(githubUsername);
      if (!githubUserResult.success) {
        return res.status(400).json({ error: githubUserResult.error });
      }
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        githubUsername: githubUsername || null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        githubUsername: true,
      },
    });

    res.json({
      success: true,
      user,
    });
  } catch (error) {
    console.error('Error updating GitHub username:', error);
    res.status(500).json({ error: error.message || 'Failed to update GitHub username' });
  }
});

/**
 * Check if a user is a collaborator on a project's GitHub repository
 * GET /api/github/projects/:projectId/collaborators/:username
 */
router.get('/projects/:projectId/collaborators/:username', requireAuth, async (req, res) => {
  try {
    const prisma = await getPrisma();
    const { projectId, username } = req.params;

    const project = await prisma.project.findUnique({
      where: { id: projectId },
    });

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    if (!project.githubRepoOwner || !project.githubRepoName) {
      return res.status(400).json({ error: 'Project is not linked to a GitHub repository' });
    }

    const isCollaborator = await checkCollaborator(
      project.githubRepoOwner,
      project.githubRepoName,
      username
    );

    res.json({
      success: true,
      isCollaborator,
      username,
      repository: `${project.githubRepoOwner}/${project.githubRepoName}`,
    });
  } catch (error) {
    console.error('Error checking collaborator:', error);
    res.status(500).json({ error: error.message || 'Failed to check collaborator status' });
  }
});

export default router;

