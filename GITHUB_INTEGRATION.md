# GitHub Integration Guide

This guide explains how to integrate GitHub repositories with your OneFlow application for automatic issue creation from Slack commands.

## Overview

The GitHub integration allows you to:
- Link GitHub repositories to projects
- Automatically create GitHub issues when tasks are assigned via Slack
- Control issue creation with command flags (`--add-issue`, `--no-issue`)
- Add labels, milestones, and assignees to GitHub issues
- Sync task status with GitHub issues

## Prerequisites

1. **GitHub Personal Access Token (PAT)**
   - Go to GitHub Settings → Developer settings → Personal access tokens → Tokens (classic)
   - Create a new token with the following permissions:
     - `repo` (Full control of private repositories)
     - `issues` (Read and write access to issues)
   - Store the token in your `.env` file as `GITHUB_TOKEN`

2. **Slack Integration**
   - Ensure your Slack bot is configured and working
   - The `/assign` command should be set up in Slack

## Setup

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Configure Environment Variables

Add to your `.env` file:

```env
GITHUB_TOKEN=your_github_personal_access_token_here
```

### 3. Run Database Migration

Update your database schema to include GitHub fields:

```bash
cd backend
npx prisma migrate dev --name add_github_integration
npx prisma generate
```

### 4. Link a GitHub Repository to a Project

Use the API to link a repository:

```bash
# Link repository to project
curl -X POST http://localhost:4000/api/github/projects/{projectId}/repo \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "repo": "owner/repo",
    "autoCreateIssues": true,
    "defaultLabels": ["bug", "enhancement"],
    "defaultMilestone": "Sprint 1"
  }'
```

Repository formats supported:
- `owner/repo` (e.g., `myorg/myrepo`)
- `https://github.com/owner/repo`
- `https://github.com/owner/repo.git`

### 5. Set GitHub Username for Users

Users need to have their GitHub username set for issue assignment:

```bash
# Set GitHub username for a user
curl -X PATCH http://localhost:4000/api/github/users/{userId}/github-username \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "githubUsername": "githubusername"
  }'
```

## Usage

### Slack Commands

#### Basic Task Assignment

```bash
/assign @username task description
```

Creates a task. If the project has a linked GitHub repository and `autoCreateIssues` is enabled, a GitHub issue will be created automatically.

#### Force Create GitHub Issue

```bash
/assign @username task description --add-issue
```

Forces GitHub issue creation even if `autoCreateIssues` is disabled.

#### Skip GitHub Issue Creation

```bash
/assign @username task description --no-issue
```

Skips GitHub issue creation even if `autoCreateIssues` is enabled.

#### Add Labels and Milestone

```bash
/assign @username Fix bug --add-issue --labels "bug,urgent" --milestone "Sprint 1"
```

Creates a task and GitHub issue with specified labels and milestone.

#### With Project

```bash
/assign @username #ProjectName Fix bug --add-issue
```

Creates a task in the specified project and creates a GitHub issue if the project has a linked repository.

### API Endpoints

#### Link GitHub Repository to Project

**POST** `/api/github/projects/:projectId/repo`

```json
{
  "repo": "owner/repo",
  "autoCreateIssues": true,
  "defaultLabels": ["bug"],
  "defaultMilestone": "Sprint 1"
}
```

#### Unlink GitHub Repository from Project

**DELETE** `/api/github/projects/:projectId/repo`

#### Update GitHub Repository Settings

**PATCH** `/api/github/projects/:projectId/repo`

```json
{
  "autoCreateIssues": false,
  "defaultLabels": ["enhancement"],
  "defaultMilestone": "Sprint 2"
}
```

#### Get Repository Labels

**GET** `/api/github/projects/:projectId/labels`

Returns available labels for the repository.

#### Get Repository Milestones

**GET** `/api/github/projects/:projectId/milestones`

Returns open milestones for the repository.

#### Set GitHub Username for User

**PATCH** `/api/github/users/:userId/github-username`

```json
{
  "githubUsername": "githubusername"
}
```

#### Check Collaborator Status

**GET** `/api/github/projects/:projectId/collaborators/:username`

Checks if a GitHub user is a collaborator on the repository.

## Error Handling

The integration handles the following error cases:

1. **Repository Not Linked**
   - Error: "Project is not linked to a GitHub repository"
   - Solution: Link a repository using the API

2. **User Not a Collaborator**
   - Error: "User is not a collaborator on repository"
   - Solution: Add the user as a collaborator on GitHub

3. **Invalid GitHub Username**
   - Error: "GitHub user not found"
   - Solution: Set the correct GitHub username for the user

4. **Repository Not Found or Not Accessible**
   - Error: "Repository not found or not accessible"
   - Solution: Check repository name and token permissions

5. **Issue Creation Failed**
   - The task is still created, but the GitHub issue creation fails
   - Error message is returned in the Slack response

## GitHub Actions Workflow Examples

### Sync Task Status to GitHub Issue

Create `.github/workflows/sync-task-status.yml`:

```yaml
name: Sync Task Status

on:
  issues:
    types: [opened, closed, reopened]

jobs:
  sync-status:
    runs-on: ubuntu-latest
    steps:
      - name: Update task status
        run: |
          # Call your API to update task status based on issue state
          curl -X PATCH ${{ secrets.ONEFLOW_API_URL }}/api/tasks/${{ github.event.issue.number }} \
            -H "Authorization: Bearer ${{ secrets.ONEFLOW_API_TOKEN }}" \
            -H "Content-Type: application/json" \
            -d '{
              "state": "${{ github.event.action == 'closed' && 'DONE' || 'IN_PROGRESS' }}"
            }'
```

### Notify on Issue Comments

Create `.github/workflows/notify-on-comment.yml`:

```yaml
name: Notify on Issue Comment

on:
  issue_comment:
    types: [created]

jobs:
  notify:
    runs-on: ubuntu-latest
    steps:
      - name: Send notification
        run: |
          # Call your API to send Slack notification
          curl -X POST ${{ secrets.ONEFLOW_API_URL }}/api/notifications \
            -H "Authorization: Bearer ${{ secrets.ONEFLOW_API_TOKEN }}" \
            -H "Content-Type: application/json" \
            -d '{
              "type": "TASK_COMMENT",
              "message": "New comment on issue #${{ github.event.issue.number }}",
              "taskId": "${{ github.event.issue.number }}"
            }'
```

## Adding New Slack Commands

To add new Slack commands (e.g., closing issues, commenting):

1. **Create Command Handler**

   Create a new route in `backend/routes/command.js` or create a new file:

   ```javascript
   router.post('/slack/command/close-issue', async (req, res) => {
     // Parse command
     // Call GitHub API to close issue
     // Update task status
   });
   ```

2. **Register Command in Slack**

   - Go to Slack API settings
   - Add new slash command
   - Point it to your endpoint

3. **Use GitHub Utility Functions**

   ```javascript
   import { updateIssue, addIssueComment } from '../utils/github.js';
   
   // Close issue
   await updateIssue({
     owner: 'owner',
     repo: 'repo',
     issueNumber: 123,
     state: 'closed'
   });
   
   // Add comment
   await addIssueComment({
     owner: 'owner',
     repo: 'repo',
     issueNumber: 123,
     body: 'Comment text'
   });
   ```

## Adding New GitHub Repositories

To add a new GitHub repository to a project:

1. **Via API** (Recommended)

   ```bash
   curl -X POST http://localhost:4000/api/github/projects/{projectId}/repo \
     -H "Authorization: Bearer YOUR_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{
       "repo": "owner/repo",
       "autoCreateIssues": true
     }'
   ```

2. **Via Database** (Not Recommended)

   Update the project directly in the database:

   ```sql
   UPDATE "Project" 
   SET "githubRepoOwner" = 'owner',
       "githubRepoName" = 'repo',
       "githubAutoCreateIssues" = true
   WHERE id = 'project-id';
   ```

## Best Practices

1. **Token Security**
   - Never commit `GITHUB_TOKEN` to version control
   - Use environment variables or secrets management
   - Rotate tokens regularly

2. **Error Handling**
   - Always handle errors gracefully
   - Log errors for debugging
   - Provide clear error messages to users

3. **Rate Limiting**
   - GitHub API has rate limits
   - Implement retry logic for failed requests
   - Cache repository data when possible

4. **User Mapping**
   - Map OneFlow users to GitHub usernames
   - Keep mappings up to date
   - Handle users without GitHub accounts

5. **Repository Access**
   - Ensure token has access to all repositories
   - Add users as collaborators before assigning issues
   - Test repository access before linking

## Troubleshooting

### Issues Not Being Created

1. Check `GITHUB_TOKEN` is set and valid
2. Verify repository is linked to project
3. Check `autoCreateIssues` setting
4. Verify user is a collaborator on repository
5. Check GitHub API rate limits

### Users Not Being Assigned

1. Verify user has `githubUsername` set
2. Check user is a collaborator on repository
3. Verify GitHub username is correct
4. Check token has proper permissions

### Labels/Milestones Not Applied

1. Verify labels exist in repository
2. Check milestone name is correct
3. Verify milestone is open (not closed)
4. Check token has write permissions

## Support

For issues or questions:
1. Check the error messages in Slack responses
2. Review server logs for detailed error information
3. Verify GitHub token permissions
4. Test repository access manually

## Future Enhancements

Potential future features:
- Automatic issue closure when tasks are marked as done
- Two-way sync between tasks and issues
- GitHub webhook integration for real-time updates
- Support for GitHub Projects
- Support for pull request linking
- Comment syncing between Slack and GitHub

