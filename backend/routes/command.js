import express from 'express';
import { getPrisma } from '../utils/db.js';

const router = express.Router();

// Handle /assign slash command
router.post('/slack/command', express.urlencoded({ extended: true }), async (req, res) => {
  console.log('Received slash command:', {
    command: req.body.command,
    text: req.body.text,
    user_id: req.body.user_id,
    user_name: req.body.user_name,
    channel_id: req.body.channel_id,
    team_id: req.body.team_id
  });

  // Verify this is the assign command
  if (req.body.command !== '/assign') {
    return res.status(400).json({ error: 'Invalid command' });
  }

  const text = req.body.text;
  console.log('Command text:', text);

  // Parse the command text (format: @username [#project-name] task description)
  // Support both: /assign @username task description
  // and: /assign @username #project-name task description
  const match = text.match(/^@?(\S+)(?:\s+#(\S+))?\s+(.+)/);
  if (!match) {
    return res.json({
      response_type: 'ephemeral',
      text: 'Please use the format: /assign @username [#project-name] task description\nExample: /assign @john #Website Redesign Fix the login bug'
    });
  }

  const [, username, projectName, taskDescription] = match;
  console.log('Parsed command:', { username, projectName, taskDescription });

  try {
    const prisma = await getPrisma();

    // Find the user
    const user = await prisma.user.findFirst({
      where: {
        name: {
          contains: username.replace('@', ''),
          mode: 'insensitive'
        }
      }
    });

    if (!user) {
      return res.json({
        response_type: 'ephemeral',
        text: `Could not find user: ${username}`
      });
    }

    // Get the user who created the task (from Slack user ID)
    const taskCreator = await prisma.user.findFirst({
      where: {
        OR: [
          { name: { contains: req.body.user_name, mode: 'insensitive' } },
          { email: { contains: req.body.user_name, mode: 'insensitive' } }
        ]
      }
    });

    if (!taskCreator) {
      return res.json({
        response_type: 'ephemeral',
        text: 'Error: Could not identify task creator. Please make sure your Slack username matches your OneFlow username.'
      });
    }

    // Find the project if specified, otherwise use default Slack project
    let project;
    if (projectName) {
      project = await prisma.project.findFirst({
        where: {
          title: {
            contains: projectName,
            mode: 'insensitive'
          }
        }
      });

      if (!project) {
        return res.json({
          response_type: 'ephemeral',
          text: `Could not find project: ${projectName}. Please check the project name and try again.`
        });
      }
    } else {
      // Find or create the default Slack project
      project = await prisma.project.findFirst({
        where: {
          title: 'Slack Tasks'
        }
      });

      if (!project) {
        project = await prisma.project.create({
          data: {
            title: 'Slack Tasks',
            description: 'Tasks created via Slack integration',
            status: 'ACTIVE',
            startDate: new Date(),
            endDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days from now
            managerId: taskCreator.id // Assign the task creator as manager
          }
        });
      }
    }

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
            id: user.id
          }
        },
        project: {
          connect: {
            id: project.id
          }
        },
        createdBy: {
          connect: {
            id: taskCreator.id
          }
        }
      },
      include: {
        assignee: true,
        project: true,
        createdBy: true
      }
    });

    // Send success response
    return res.json({
      response_type: 'in_channel',
      blocks: [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `✅ Task created by *${task.createdBy.name}* and assigned to *${task.assignee.name}*`
          }
        },
        {
          type: 'section',
          fields: [
            {
              type: 'mrkdwn',
              text: `*Task ID:*\\n${task.id}`
            },
            {
              type: 'mrkdwn',
              text: `*Status:*\\n${task.state}`
            }
          ]
        },
        {
          type: 'section',
          fields: [
            {
              type: 'mrkdwn',
              text: `*Project:*\\n${task.project.title}`
            },
            {
              type: 'mrkdwn',
              text: `*Priority:*\\n${task.priority}`
            }
          ]
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*Description:*\\n${task.description}`
          }
        }
      ]
    });

  } catch (error) {
    console.error('Error handling command:', error);
    return res.json({
      response_type: 'ephemeral',
      text: `Error creating task: ${error.message}`
    });
  }
});

export default router;