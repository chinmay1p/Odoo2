import express from 'express';
import { getPrisma } from '../utils/db.js';
import crypto from 'crypto';

const router = express.Router();

// Verify Slack request signature
function verifySlackSignature(req, res, next, rawBody) {
  const slackSignature = req.headers['x-slack-signature'];
  const timestamp = req.headers['x-slack-request-timestamp'];

  if (!slackSignature || !timestamp) {
    return res.status(400).json({ error: 'Missing Slack signature' });
  }

  // Check timestamp to prevent replay attacks
  const fiveMinutesAgo = Math.floor(Date.now() / 1000) - 300;
  if (parseInt(timestamp) < fiveMinutesAgo) {
    return res.status(400).json({ error: 'Request too old' });
  }

  // Use the raw body string for signature verification
  const body = typeof rawBody === 'string' ? rawBody : rawBody.toString();
  const sigBasestring = `v0:${timestamp}:${body}`;
  const mySignature = 'v0=' + crypto
    .createHmac('sha256', process.env.SLACK_SIGNING_SECRET)
    .update(sigBasestring, 'utf8')
    .digest('hex');

  if (crypto.timingSafeEqual(
    Buffer.from(mySignature, 'utf8'),
    Buffer.from(slackSignature, 'utf8')
  )) {
    next();
  } else {
    res.status(400).json({ error: 'Invalid signature' });
  }
}

// Parse assignment message: @assign username [#project-name] task description
function parseAssignmentMessage(text) {
  console.log('Parsing message:', text);
  
  // Pattern to match "@assign username [#project-name] task description"
  // Support both: @assign username task description
  // and: @assign username #project-name task description
  const pattern = /^@assign\s+(\S+)(?:\s+#(\S+))?\s+(.+)/i;
  const match = text.match(pattern);
  
  if (!match) {
    console.log('No match found for assignment pattern');
    return null;
  }
  
  const result = {
    username: match[1],
    projectName: match[2] || null,
    taskDescription: match[3].trim()
  };
  
  console.log('Parsed assignment:', result);
  return result;
}

// Handle webhook
router.post('/slack/events', express.raw({ type: 'application/json' }), async (req, res) => {
  // Save raw body for signature verification
  const rawBodyString = req.body.toString();
  
  // Parse the body for initial check (URL verification)
  let body;
  try {
    body = JSON.parse(rawBodyString);
  } catch (error) {
    return res.status(400).json({ error: 'Invalid JSON' });
  }

  // Handle Slack URL verification without signature check
  if (body && body.type === 'url_verification') {
    console.log('Handling URL verification from Slack');
    return res.json({ challenge: body.challenge });
  }
  
  // For all other requests, verify signature
  // Set req.body to parsed object for use in handler
  req.body = body;
  verifySlackSignature(req, res, async () => {
    try {
      // Handle Slack URL verification (already handled above, but keeping for consistency)
      if (req.body.type === 'url_verification') {
        return res.json({ challenge: req.body.challenge });
      }

      // Handle message events
      if (req.body.event && req.body.event.type === 'message') {
        const event = req.body.event;
        console.log('Received Slack event:', event);
        
        // Ignore bot messages to prevent loops
        if (event.bot_id || event.subtype === 'bot_message') {
          console.log('Ignoring bot message');
          return res.sendStatus(200);
        }

        // Make sure we have text to parse
        if (!event.text) {
          console.log('No text in message');
          return res.sendStatus(200);
        }

        console.log('Processing message:', event.text);
        const parsed = parseAssignmentMessage(event.text);
        if (!parsed) {
          console.log('Not an assignment message');
          return res.sendStatus(200);
        }

        try {
          const prisma = await getPrisma();

          // Find the user
          const user = await prisma.user.findFirst({
            where: {
              name: {
                contains: parsed.username,
                mode: 'insensitive'
              }
            }
          });

          if (!user) {
            // Send error message back to Slack
            await fetch('https://slack.com/api/chat.postMessage', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${process.env.SLACK_BOT_TOKEN}`
              },
              body: JSON.stringify({
                channel: event.channel,
                thread_ts: event.ts,
                text: `❌ Could not find user: ${parsed.username}`
              })
            });
            return res.sendStatus(200);
          }

          console.log('Found user:', user);

          // Get the task creator (from Slack user)
          const taskCreator = await prisma.user.findFirst({
            where: {
              OR: [
                { name: { contains: event.user, mode: 'insensitive' } }
              ]
            }
          });

          if (!taskCreator) {
            await fetch('https://slack.com/api/chat.postMessage', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${process.env.SLACK_BOT_TOKEN}`
              },
              body: JSON.stringify({
                channel: event.channel,
                thread_ts: event.ts,
                text: '❌ Error: Could not identify task creator. Please make sure your Slack username matches your OneFlow username.'
              })
            });
            return res.sendStatus(200);
          }

          // Find the project if specified, otherwise use default Slack project
          let project;
          if (parsed.projectName) {
            project = await prisma.project.findFirst({
              where: {
                title: {
                  contains: parsed.projectName,
                  mode: 'insensitive'
                }
              }
            });

            if (!project) {
              await fetch('https://slack.com/api/chat.postMessage', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${process.env.SLACK_BOT_TOKEN}`
                },
                body: JSON.stringify({
                  channel: event.channel,
                  thread_ts: event.ts,
                  text: `❌ Could not find project: ${parsed.projectName}. Please check the project name and try again.`
                })
              });
              return res.sendStatus(200);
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
                  managerId: taskCreator.id
                }
              });
            }
          }

          // Create the task
          const task = await prisma.task.create({
            data: {
              title: parsed.taskDescription.split('\\n')[0],
              description: parsed.taskDescription,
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

          // Send confirmation back to Slack
          await fetch('https://slack.com/api/chat.postMessage', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${process.env.SLACK_BOT_TOKEN}`
            },
            body: JSON.stringify({
              channel: event.channel,
              thread_ts: event.ts,
              text: `✅ Task created and assigned to ${user.name}\\n*Task ID:* ${task.id}\\n*Status:* ${task.state}\\n*Project:* ${task.project.title}\\n*Description:* ${task.description}`
            })
          });
          
          return res.sendStatus(200);
        } catch (error) {
          console.error('Error handling webhook:', error);
          // Send error message back to Slack
          if (event && event.channel && event.ts) {
            await fetch('https://slack.com/api/chat.postMessage', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${process.env.SLACK_BOT_TOKEN}`
              },
              body: JSON.stringify({
                channel: event.channel,
                thread_ts: event.ts,
                text: `❌ Error creating task: ${error.message}`
              })
            });
          }
          return res.sendStatus(200);
        }
      }

      // For other event types, just acknowledge
      return res.sendStatus(200);
    } catch (error) {
      console.error('Error in webhook handler:', error);
      return res.sendStatus(200);
    }
  }, rawBodyString);
});

export default router;