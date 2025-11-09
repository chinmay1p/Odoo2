# GitHub & slack Integration Implementation Summary

## Overview

This implementation adds GitHub integration to the OneFlow application, allowing automatic creation of GitHub issues when tasks are assigned via Slack commands. It also includes a Slack Events webhook to create tasks from channel messages using a simple pattern.

## Files Created

### 1. `backend/utils/github.js`
   - GitHub API integration utility module
   - Functions for creating issues, validating repositories, checking collaborators
   - Support for labels, milestones, and assignees
   - Comprehensive error handling

### 2. `backend/routes/github.js`
   - API routes for managing GitHub repository links
   - Endpoints for linking/unlinking repositories
   - User GitHub username management
   - Repository labels and milestones retrieval
   - Collaborator status checking

### 3. `backend/routes/command.js` (Updated)
   - Enhanced Slack command parser with flag support
   - Support for `--add-issue`, `--no-issue` flags
   - Support for `--labels` and `--milestone` flags
   - GitHub issue creation integration
   - Error handling and user feedback

### 4. `backend/routes/webhook.js`
   - Slack Events webhook endpoint handler
   - Verifies Slack signatures (`X-Slack-Signature`, `X-Slack-Request-Timestamp`)
   - Handles Slack `url_verification` challenge
   - Parses messages like `@assign username [#project-name] task description`
   - Creates OneFlow tasks and posts Slack thread confirmations

### 5. Documentation Files
   - `GITHUB_INTEGRATION.md` - Comprehensive integration guide
   - `GITHUB_QUICK_START.md` - Quick start guide
   - `.github/workflows/` - Example GitHub Actions workflows

## Files Modified

### 1. `backend/prisma/schema.prisma`
   - Added GitHub fields to `Project` model:
     - `githubRepoOwner`
     - `githubRepoName`
     - `githubAutoCreateIssues`
     - `githubDefaultLabels`
     - `githubDefaultMilestone`
   - Added GitHub fields to `Task` model:
     - `githubIssueNumber`
     - `githubIssueUrl`
     - `githubIssueLabels`
     - `githubIssueMilestone`
   - Added GitHub field to `User` model:
     - `githubUsername`

### 2. `backend/package.json`
   - Added `@octokit/rest` dependency

### 3. `backend/app.js`
   - Added GitHub routes
   - Mounted Slack webhook routes at `/api/webhook`

### 4. `backend/server.js`
   - Added GitHub initialization

### 5. `README.md`
   - Added GitHub integration section
   - Updated environment variables section

## Features Implemented

### 1. Repository Linking
   - Link GitHub repositories to projects via API
   - Support for organization and personal repositories
   - Repository validation and access checking
   - Default settings (auto-create issues, labels, milestones)

### 2. Slack Command Enhancements
   - `/assign @username task` - Basic task assignment
   - `/assign @username task --add-issue` - Force GitHub issue creation
   - `/assign @username task --no-issue` - Skip GitHub issue creation
   - `/assign @username task --labels "bug,urgent"` - Add labels
   - `/assign @username task --milestone "Sprint 1"` - Add milestone
   - Combined flags support

### 3. GitHub Issue Creation
   - Automatic issue creation based on project settings
   - Manual control via flags
   - Label and milestone support
   - Assignee mapping (OneFlow users → GitHub users)
   - Task linking (store GitHub issue number and URL)

### 4. Slack Events Webhook
   - Endpoint: `POST /api/webhook/slack/events`
   - Verifies Slack signatures with `SLACK_SIGNING_SECRET`
   - Supports Slack `url_verification` challenge
   - Listens for `message` events (ignores bot messages)
   - Parses pattern: `@assign username [#project-name] task description`
   - Creates tasks and replies in the message thread

### 5. Error Handling
   - Repository not linked
   - User not a collaborator
   - Invalid GitHub username
   - Repository not found or inaccessible
   - Issue creation failures (task still created)

### 6. API Endpoints
   - `POST /api/github/projects/:projectId/repo` - Link repository
   - `DELETE /api/github/projects/:projectId/repo` - Unlink repository
   - `PATCH /api/github/projects/:projectId/repo` - Update settings
   - `GET /api/github/projects/:projectId/labels` - Get labels
   - `GET /api/github/projects/:projectId/milestones` - Get milestones
   - `PATCH /api/github/users/:userId/github-username` - Set GitHub username
   - `GET /api/github/projects/:projectId/collaborators/:username` - Check collaborator
   - `POST /api/webhook/slack/events` - Slack Events webhook endpoint

## Setup Requirements

### 1. Environment Variables
   - `GITHUB_TOKEN` - GitHub Personal Access Token with `repo` and `issues` permissions
   - `SLACK_SIGNING_SECRET` - Slack app signing secret for webhook verification
   - `SLACK_BOT_TOKEN` - Slack bot token for posting confirmations
   - `SLACK_APP_TOKEN` - Required if using Bolt socket mode (used in `backend/utils/slack.js`)
   - `SLACK_CHANNEL_ID` - Channel used for connectivity test (Bolt)

### 2. Database Migration
   ```bash
   npx prisma migrate dev --name add_github_integration
   npx prisma generate
   ```

### 3. Dependencies
   ```bash
   npm install
   ```

## Usage Flow

1. **Setup**
   - Set `GITHUB_TOKEN` in `.env`
   - Set Slack env vars (`SLACK_SIGNING_SECRET`, `SLACK_BOT_TOKEN`, optional Bolt variables)
   - Run database migration
   - Install dependencies

2. **Link Repository**
   - Use API to link GitHub repository to project
   - Set default settings (auto-create issues, labels, milestones)

3. **Set GitHub Usernames**
   - Map OneFlow users to GitHub usernames
   - Ensure users are collaborators on repository

4. **Configure Slack App (Events API)**
   - In Slack App > Event Subscriptions, enable and set Request URL to `https://<your-domain>/api/webhook/slack/events`
   - Slack will send a `url_verification` challenge which the endpoint handles
   - Subscribe to message events (e.g., `message.channels`, `message.groups`, `message.im` as needed)
   - Add OAuth scopes like `chat:write`, `channels:history` as required

5. **Use Slack Commands / Messages**
   - Create tasks with `/assign` command
   - Use flags to control GitHub issue creation
   - Add labels and milestones as needed
   - Or post messages in channels using: `@assign username [#project-name] task description`

## Error Scenarios Handled

1. **Repository Not Linked**
   - Error message: "Project is not linked to a GitHub repository"
   - Task is still created

2. **User Not a Collaborator**
   - Error message: "User is not a collaborator on repository"
   - Task is created, but issue assignment fails

3. **Invalid GitHub Username**
   - Error message: "GitHub user not found"
   - Task is created, but issue assignment fails

4. **Repository Not Found**
   - Error message: "Repository not found or not accessible"
   - Task is created, but issue creation fails

5. **Issue Creation Failed**
   - Error message displayed in Slack response
   - Task is still created successfully

## Extensibility

The implementation is designed to be easily extended:

1. **New Slack Commands**
   - Add new command handlers in `backend/routes/command.js`
   - Use GitHub utility functions from `backend/utils/github.js`

2. **Additional GitHub Features**
   - Add new functions to `backend/utils/github.js`
   - Use Octokit client for GitHub API interactions

3. **Two-Way Sync**
   - Use GitHub webhooks to sync issue updates back to tasks
   - Example workflows provided in `.github/workflows/`

## Testing

To test the integration:

1. **Link Repository**
   ```bash
   curl -X POST http://localhost:4000/api/github/projects/{projectId}/repo \
     -H "Authorization: Bearer {token}" \
     -H "Content-Type: application/json" \
     -d '{"repo": "owner/repo", "autoCreateIssues": true}'
   ```

2. **Set GitHub Username**
   ```bash
   curl -X PATCH http://localhost:4000/api/github/users/{userId}/github-username \
     -H "Authorization: Bearer {token}" \
     -H "Content-Type: application/json" \
     -d '{"githubUsername": "username"}'
   ```

3. **Test Slack Command**
   ```bash
   /assign @username Fix bug --add-issue --labels "bug"
   ```

4. **Test Slack Webhook (simulate event)**
   ```bash
   curl -X POST http://localhost:4000/api/webhook/slack/events \
     -H "Content-Type: application/json" \
     -d '{
       "event": {
         "type": "message",
         "channel": "C123",
         "ts": "1730700000.000100",
         "user": "U123",
         "text": "@assign john #Website Fix login bug"
       }
     }'
   ```
   Note: In production, Slack will sign requests. The handler validates signatures and rejects unsigned/invalid requests.

## Next Steps

Potential enhancements:
- Two-way sync (GitHub issues → tasks)
- GitHub webhook integration
- Comment syncing
- Pull request linking
- GitHub Projects support
- Issue status synchronization

## Security Considerations

1. **Token Storage**
   - GitHub token stored in environment variables
   - Never committed to version control

2. **Access Control**
   - Repository linking restricted to ADMIN and MANAGER roles
   - User GitHub username can be set by user or admin/manager

3. **Error Messages**
   - Error messages don't expose sensitive information
   - Detailed errors logged server-side only

4. **Slack Webhook Verification**
   - Validates `X-Slack-Signature` using `SLACK_SIGNING_SECRET`
   - Enforces timestamp freshness (±5 minutes) to prevent replay attacks
   - Uses raw request body for HMAC validation

## Maintenance

1. **Token Rotation**
   - Rotate GitHub tokens regularly
   - Update `GITHUB_TOKEN` in `.env`

2. **User Mapping**
   - Keep GitHub username mappings up to date
   - Verify users are collaborators on repositories

3. **Repository Access**
   - Ensure token has access to all repositories
   - Test repository access after token changes


