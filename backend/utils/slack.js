import { App } from '@slack/bolt';
import { WebClient } from '@slack/web-api';
import { getPrisma } from './db.js';
const slack = new App({
  token: process.env.SLACK_BOT_TOKEN,
  signingSecret: process.env.SLACK_SIGNING_SECRET,
  socketMode: true,
  appToken: process.env.SLACK_APP_TOKEN,
  port: process.env.PORT || 4000
});

console.log('Creating Slack app with config:', {
  hasBotToken: !!process.env.SLACK_BOT_TOKEN,
  hasSigningSecret: !!process.env.SLACK_SIGNING_SECRET,
  hasAppToken: !!process.env.SLACK_APP_TOKEN,
  socketMode: true
});

const webClient = new WebClient(process.env.SLACK_BOT_TOKEN);

// Parse message for @mentions and task creation
// Format: @username-task [#project-name] task description
async function parseMessage(text) {
  // Pattern to match "@username-task [#project-name] task description"
  // Support both: @username-task task description
  // and: @username-task #project-name task description
  const tagPattern = /@([a-zA-Z0-9_-]+)-task(?:\s+#(\S+))?\s+(.+)/;
  const matches = text.match(tagPattern);
  
  if (!matches) return null;
  
  return {
    username: matches[1],
    projectName: matches[2] || null,
    taskDescription: matches[3]
  };
}

// Create a task from Slack message
async function createTaskFromMessage(username, description, channelId, messageTs, projectName = null, taskCreatorId = null) {
  const prisma = await getPrisma();
  
  try {
    // Find the user by username
    const user = await prisma.user.findFirst({
      where: { 
        name: {
          contains: username,
          mode: 'insensitive'
        }
      }
    });

    if (!user) {
      await webClient.chat.postMessage({
        channel: channelId,
        thread_ts: messageTs,
        text: `Could not find user: ${username}`
      });
      return;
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
        await webClient.chat.postMessage({
          channel: channelId,
          thread_ts: messageTs,
          text: `❌ Could not find project: ${projectName}. Please check the project name and try again.`
        });
        return;
      }
    } else {
      // Find or create the default Slack project
      project = await prisma.project.findFirst({
        where: {
          title: 'Slack Tasks'
        }
      });

      if (!project) {
        // Use taskCreatorId if provided, otherwise use the assignee
        const managerId = taskCreatorId || user.id;
        project = await prisma.project.create({
          data: {
            title: 'Slack Tasks',
            description: 'Tasks created via Slack integration',
            status: 'ACTIVE',
            startDate: new Date(),
            endDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days from now
            managerId: managerId
          }
        });
      }
    }

    // Get or use default task creator
    let taskCreator;
    if (taskCreatorId) {
      taskCreator = await prisma.user.findUnique({
        where: { id: taskCreatorId }
      });
    }
    
    // If no task creator specified, use the assignee as fallback
    if (!taskCreator) {
      taskCreator = user;
    }

    // Create the task
    const task = await prisma.task.create({
      data: {
        title: description.split('\\n')[0],
        description,
        state: 'NEW',
        priority: 'MEDIUM',
        project: {
          connect: {
            id: project.id
          }
        },
        assignee: {
          connect: {
            id: user.id
          }
        },
        createdBy: {
          connect: {
            id: taskCreator.id
          }
        }
      },
      include: {
        project: true
      }
    });

    // Notify in Slack thread
    await webClient.chat.postMessage({
      channel: channelId,
      thread_ts: messageTs,
      text: `✅ Task created and assigned to ${user.name}\\n*Task ID:* ${task.id}\\n*Status:* ${task.state}\\n*Project:* ${task.project.title}`
    });

    return task;
  } catch (error) {
    console.error('Error creating task:', error);
    await webClient.chat.postMessage({
      channel: channelId,
      thread_ts: messageTs,
      text: `Failed to create task: ${error.message}`
    });
  }
}

// Handle incoming messages
slack.event('message', async ({ event, say }) => {
  console.log('Received message event:', event);
  
  if (!event.text) return;

  const parsed = await parseMessage(event.text);
  if (!parsed) {
    console.log('No task pattern found in message:', event.text);
    return;
  }

  console.log('Parsed message:', parsed);

  try {
    await createTaskFromMessage(
      parsed.username,
      parsed.taskDescription,
      event.channel,
      event.ts,
      parsed.projectName,
      event.user ? await getUserIdFromSlackId(event.user) : null
    );
  } catch (error) {
    console.error('Error creating task:', error);
    await say({
      text: `Error creating task: ${error.message}`,
      thread_ts: event.ts
    });
  }
});

// Helper function to get user ID from Slack user ID
async function getUserIdFromSlackId(slackUserId) {
  try {
    // Get Slack user info
    const slackUser = await webClient.users.info({ user: slackUserId });
    const slackUserName = slackUser.user?.name;
    
    if (!slackUserName) return null;
    
    // Find user in database
    const prisma = await getPrisma();
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { name: { contains: slackUserName, mode: 'insensitive' } },
          { email: { contains: slackUser.user?.email || '', mode: 'insensitive' } }
        ]
      }
    });
    
    return user?.id || null;
  } catch (error) {
    console.error('Error getting user ID from Slack ID:', error);
    return null;
  }
}

// Handle mentions
slack.event('app_mention', async ({ event, say }) => {
  console.log('Bot was mentioned:', event);
  
  if (!event.text) return;

  const parsed = await parseMessage(event.text);
  if (!parsed) {
    await say({
      text: 'To create a task, use the format: @username-task [#project-name] Your task description\nExample: @john-task #Website Redesign Fix the login bug',
      thread_ts: event.ts
    });
    return;
  }

  try {
    await createTaskFromMessage(
      parsed.username,
      parsed.taskDescription,
      event.channel,
      event.ts,
      parsed.projectName,
      event.user ? await getUserIdFromSlackId(event.user) : null
    );
  } catch (error) {
    console.error('Error creating task:', error);
    await say({
      text: `Error creating task: ${error.message}`,
      thread_ts: event.ts
    });
  }
});

export async function initializeSlack() {
  try {
    console.log('Starting Slack app with config:', {
      hasToken: !!process.env.SLACK_BOT_TOKEN,
      hasSigningSecret: !!process.env.SLACK_SIGNING_SECRET,
      hasAppToken: !!process.env.SLACK_APP_TOKEN,
      hasChannelId: !!process.env.SLACK_CHANNEL_ID
    });
    
    await slack.start(process.env.PORT || 3000);
    console.log('⚡️ Slack Bolt app is running!');

    // Test message to verify connection
    try {
      await webClient.chat.postMessage({
        channel: process.env.SLACK_CHANNEL_ID
        // text: 'OneFlow bot is now connected and ready to create tasks!'
      });
      console.log('Successfully sent test message to Slack');
    } catch (messageError) {
      console.error('Error sending test message:', messageError);
    }
  } catch (error) {
    console.error('Error starting Slack app:', error);
    console.error('Error details:', {
      name: error.name,
      message: error.message,
      code: error.code,
      stack: error.stack
    });
  }
}

export async function sendTaskNotification(userId, taskId, message) {
  try {
    const prisma = await getPrisma();
    const user = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!user) return;

    await webClient.chat.postMessage({
      channel: process.env.SLACK_CHANNEL_ID,
      text: `Hey ${user.name}! ${message}\\nTask ID: ${taskId}`
    });
  } catch (error) {
    console.error('Error sending Slack notification:', error);
  }
}