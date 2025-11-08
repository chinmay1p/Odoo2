import express from 'express';
import { getPrisma } from '../utils/db.js';
import {
  createIssue,
  parseRepoString,
  validateRepository,
  checkCollaborator,
  getGitHubUser,
} from '../utils/github.js';

const router = express.Router();

/**
 * Parse command text with flags
 * Supports:
 * - /assign @username task description
 * - /assign @username #project-name task description
 * - /assign @username task --add-issue
 * - /assign @username task --no-issue
 * - /assign @username task --labels "bug,urgent" --milestone "Sprint 1"
 */
function parseCommand(text) {
  // Extract flags first
  const flags = {
    addIssue: false,
    noIssue: false,
    labels: [],
    milestone: null,
  };

  // Check for --add-issue flag
  if (text.includes('--add-issue')) {
    flags.addIssue = true;
    text = text.replace(/\s*--add-issue\s*/g, ' ').trim();
  }

  // Check for --no-issue flag
  if (text.includes('--no-issue')) {
    flags.noIssue = true;
    text = text.replace(/\s*--no-issue\s*/g, ' ').trim();
  }

  // Extract --labels flag
  const labelsMatch = text.match(/--labels\s+["']?([^"']+)["']?/);
  if (labelsMatch) {
    flags.labels = labelsMatch[1].split(',').map((l) => l.trim()).filter(Boolean);
    text = text.replace(/--labels\s+["']?[^"']+["']?\s*/g, ' ').trim();
  }

  // Extract --milestone flag
  const milestoneMatch = text.match(/--milestone\s+["']?([^"']+)["']?/);
  if (milestoneMatch) {
    flags.milestone = milestoneMatch[1].trim();
    text = text.replace(/--milestone\s+["']?[^"']+["']?\s*/g, ' ').trim();
  }

  // Parse the remaining command (format: @username [#project-name] task description)
  const match = text.match(/^@?(\S+)(?:\s+#(\S+))?\s+(.+)/);
  if (!match) {
    return null;
  }

  const [, username, projectName, taskDescription] = match;

  return {
    username: username.replace('@', ''),
    projectName: projectName || null,
    taskDescription: taskDescription.trim(),
    flags,
  };
}

/**
 * Determine if GitHub issue should be created
 */
function shouldCreateGitHubIssue(flags, project) {
  // Explicit flags take precedence
  if (flags.noIssue) {
    return false;
  }
  if (flags.addIssue) {
    return true;
  }

  // If no explicit flags, check project settings
  if (project.githubRepoOwner && project.githubRepoName) {
    return project.githubAutoCreateIssues || false;
  }

  return false;
}

/**
 * Create GitHub issue for a task
 */
async function createGitHubIssueForTask(task, project, assignee, flags) {
  try {
    // Validate repository is linked
    if (!project.githubRepoOwner || !project.githubRepoName) {
      return {
        success: false,
        error: 'Project is not linked to a GitHub repository. Use the API to link a repository first.',
      };
    }

    // Get GitHub username for assignee
    let githubAssignee = null;
    if (assignee.githubUsername) {
      githubAssignee = assignee.githubUsername;
    } else {
      // Try to find GitHub user by email or name
      const githubUserResult = await getGitHubUser(assignee.email?.split('@')[0] || assignee.name);
      if (githubUserResult.success) {
        githubAssignee = githubUserResult.user.login;
      }
    }

    // Build labels list (combine project defaults and flags)
    const labels = [
      ...(project.githubDefaultLabels || []),
      ...(flags.labels || []),
    ];

    // Build milestone (use flag or project default)
    const milestone = flags.milestone || project.githubDefaultMilestone || null;

    // Create the issue
    const issueResult = await createIssue({
      owner: project.githubRepoOwner,
      repo: project.githubRepoName,
      title: task.title,
      body: task.description || task.title,
      labels: labels.length > 0 ? labels : undefined,
      milestone: milestone || undefined,
      assignee: githubAssignee || undefined,
    });

    if (!issueResult.success) {
      return issueResult;
    }

    // Update task with GitHub issue information
    const prisma = await getPrisma();
    await prisma.task.update({
      where: { id: task.id },
      data: {
        githubIssueNumber: issueResult.issue.number,
        githubIssueUrl: issueResult.issue.url,
        githubIssueLabels: issueResult.issue.labels,
        githubIssueMilestone: issueResult.issue.milestone,
      },
    });

    return {
      success: true,
      issue: issueResult.issue,
    };
  } catch (error) {
    console.error('Error creating GitHub issue:', error);
    return {
      success: false,
      error: error.message || 'Failed to create GitHub issue',
    };
  }
}

// Handle /assign slash command
router.post('/slack/command', express.urlencoded({ extended: true }), async (req, res) => {
  console.log('Received slash command:', {
    command: req.body.command,
    text: req.body.text,
    user_id: req.body.user_id,
    user_name: req.body.user_name,
    channel_id: req.body.channel_id,
    team_id: req.body.team_id,
  });

  // Verify this is the assign command
  if (req.body.command !== '/assign') {
    return res.status(400).json({ error: 'Invalid command' });
  }

  const text = req.body.text;
  console.log('Command text:', text);

  // Parse the command
  const parsed = parseCommand(text);
  if (!parsed) {
    return res.json({
      response_type: 'ephemeral',
      text:
        'Please use the format: /assign @username [#project-name] task description [flags]\n' +
        'Flags:\n' +
        '  --add-issue    Force create GitHub issue\n' +
        '  --no-issue     Skip GitHub issue creation\n' +
        '  --labels "label1,label2"    Add labels to GitHub issue\n' +
        '  --milestone "milestone-name"    Add milestone to GitHub issue\n' +
        '\n' +
        'Examples:\n' +
        '  /assign @john Fix the login bug\n' +
        '  /assign @john #Website Redesign Fix the login bug --add-issue\n' +
        '  /assign @john Fix bug --labels "bug,urgent" --milestone "Sprint 1"',
    });
  }

  const { username, projectName, taskDescription, flags } = parsed;
  console.log('Parsed command:', { username, projectName, taskDescription, flags });

  try {
    const prisma = await getPrisma();

    // Find the user
    const user = await prisma.user.findFirst({
      where: {
        name: {
          contains: username,
          mode: 'insensitive',
        },
      },
    });

    if (!user) {
      return res.json({
        response_type: 'ephemeral',
        text: `Could not find user: ${username}`,
      });
    }

    // Get the user who created the task (from Slack user ID)
    const taskCreator = await prisma.user.findFirst({
      where: {
        OR: [
          { name: { contains: req.body.user_name, mode: 'insensitive' } },
          { email: { contains: req.body.user_name, mode: 'insensitive' } },
        ],
      },
    });

    if (!taskCreator) {
      return res.json({
        response_type: 'ephemeral',
        text:
          'Error: Could not identify task creator. Please make sure your Slack username matches your OneFlow username.',
      });
    }

    // Find the project if specified, otherwise use default Slack project
    let project;
    if (projectName) {
      project = await prisma.project.findFirst({
        where: {
          title: {
            contains: projectName,
            mode: 'insensitive',
          },
        },
      });

      if (!project) {
        return res.json({
          response_type: 'ephemeral',
          text: `Could not find project: ${projectName}. Please check the project name and try again.`,
        });
      }
    } else {
      // Find or create the default Slack project
      project = await prisma.project.findFirst({
        where: {
          title: 'Slack Tasks',
        },
      });

      if (!project) {
        project = await prisma.project.create({
          data: {
            title: 'Slack Tasks',
            description: 'Tasks created via Slack integration',
            status: 'ACTIVE',
            startDate: new Date(),
            endDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days from now
            managerId: taskCreator.id, // Assign the task creator as manager
          },
        });
      }
    }

    // Reload project to ensure we have all fields including GitHub fields
    const projectWithGitHub = await prisma.project.findUnique({
      where: { id: project.id },
    });

    // Create the task
    const task = await prisma.task.create({
      data: {
        title: taskDescription.split('\\n')[0],
        description: taskDescription,
        state: 'NEW',
        priority: 'MEDIUM',
        dueDate: null,
        assignee: {
          connect: {
            id: user.id,
          },
        },
        project: {
          connect: {
            id: project.id,
          },
        },
        createdBy: {
          connect: {
            id: taskCreator.id,
          },
        },
      },
      include: {
        assignee: true,
        project: true,
        createdBy: true,
      },
    });

    // Determine if GitHub issue should be created
    const shouldCreateIssue = shouldCreateGitHubIssue(flags, projectWithGitHub);
    let githubIssueResult = null;
    let githubIssueError = null;

    if (shouldCreateIssue) {
      githubIssueResult = await createGitHubIssueForTask(
        task,
        projectWithGitHub,
        user,
        flags
      );

      if (!githubIssueResult.success) {
        githubIssueError = githubIssueResult.error;
        console.error('GitHub issue creation failed:', githubIssueError);
      }
    }

    // Build response blocks
    const blocks = [
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `✅ Task created by *${task.createdBy.name}* and assigned to *${task.assignee.name}*`,
        },
      },
      {
        type: 'section',
        fields: [
          {
            type: 'mrkdwn',
            text: `*Task ID:*\n${task.id}`,
          },
          {
            type: 'mrkdwn',
            text: `*Status:*\n${task.state}`,
          },
        ],
      },
      {
        type: 'section',
        fields: [
          {
            type: 'mrkdwn',
            text: `*Project:*\n${task.project.title}`,
          },
          {
            type: 'mrkdwn',
            text: `*Priority:*\n${task.priority}`,
          },
        ],
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*Description:*\n${task.description}`,
        },
      },
    ];

    // Add GitHub issue information if created
    if (githubIssueResult && githubIssueResult.success) {
      blocks.push({
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `🔗 *GitHub Issue Created:*\n<${githubIssueResult.issue.url}|#${githubIssueResult.issue.number}>`,
        },
      });

      if (githubIssueResult.issue.labels.length > 0) {
        blocks.push({
          type: 'context',
          elements: [
            {
              type: 'mrkdwn',
              text: `*Labels:* ${githubIssueResult.issue.labels.join(', ')}`,
            },
          ],
        });
      }

      if (githubIssueResult.issue.milestone) {
        blocks.push({
          type: 'context',
          elements: [
            {
              type: 'mrkdwn',
              text: `*Milestone:* ${githubIssueResult.issue.milestone}`,
            },
          ],
        });
      }
    } else if (shouldCreateIssue && githubIssueError) {
      // Add error message if issue creation was attempted but failed
      blocks.push({
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `⚠️ *GitHub Issue Creation Failed:*\n${githubIssueError}\n\nTask was created successfully, but GitHub issue was not created.`,
        },
      });
    }

    // Send success response
    return res.json({
      response_type: 'in_channel',
      blocks,
    });
  } catch (error) {
    console.error('Error handling command:', error);
    return res.json({
      response_type: 'ephemeral',
      text: `Error creating task: ${error.message}`,
    });
  }
});

export default router;
