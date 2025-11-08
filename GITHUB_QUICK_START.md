# GitHub Integration Quick Start

## 1. Install Dependencies

```bash
cd backend
npm install
```

## 2. Set Environment Variable

Add to `backend/.env`:

```env
GITHUB_TOKEN=ghp_your_github_personal_access_token_here
```

## 3. Run Migration

```bash
cd backend
npx prisma migrate dev --name add_github_integration
npx prisma generate
```

## 4. Link Repository to Project

```bash
# Get your JWT token first (login via API)
TOKEN="your-jwt-token"
PROJECT_ID="your-project-id"

curl -X POST http://localhost:4000/api/github/projects/$PROJECT_ID/repo \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "repo": "owner/repo-name",
    "autoCreateIssues": true,
    "defaultLabels": ["bug"],
    "defaultMilestone": "Sprint 1"
  }'
```

## 5. Set GitHub Username for Users

```bash
USER_ID="user-id"
GITHUB_USERNAME="githubusername"

curl -X PATCH http://localhost:4000/api/github/users/$USER_ID/github-username \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{
    \"githubUsername\": \"$GITHUB_USERNAME\"
  }"
```

## 6. Test Slack Commands

### Basic task assignment (no GitHub issue)
```bash
/assign @username Fix the login bug
```

### Create task and GitHub issue
```bash
/assign @username Fix the login bug --add-issue
```

### Create task with labels and milestone
```bash
/assign @username Fix bug --add-issue --labels "bug,urgent" --milestone "Sprint 1"
```

### Skip GitHub issue creation
```bash
/assign @username Fix bug --no-issue
```

## Common Issues

### "Repository not found or not accessible"
- Check that `GITHUB_TOKEN` is set correctly
- Verify token has `repo` and `issues` permissions
- Check repository name is correct

### "User is not a collaborator"
- Add the user as a collaborator on GitHub
- Verify GitHub username is set correctly in OneFlow

### "GitHub user not found"
- Set the correct GitHub username for the user
- Use the API endpoint: `PATCH /api/github/users/:userId/github-username`

## API Endpoints Reference

- `POST /api/github/projects/:projectId/repo` - Link repository
- `DELETE /api/github/projects/:projectId/repo` - Unlink repository
- `PATCH /api/github/projects/:projectId/repo` - Update settings
- `GET /api/github/projects/:projectId/labels` - Get labels
- `GET /api/github/projects/:projectId/milestones` - Get milestones
- `PATCH /api/github/users/:userId/github-username` - Set GitHub username
- `GET /api/github/projects/:projectId/collaborators/:username` - Check collaborator

## Next Steps

See [GITHUB_INTEGRATION.md](./GITHUB_INTEGRATION.md) for detailed documentation.

