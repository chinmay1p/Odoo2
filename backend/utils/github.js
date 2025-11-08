import { Octokit } from '@octokit/rest';

/**
 * GitHub Integration Utility
 * 
 * This module handles all GitHub API interactions including:
 * - Creating issues
 * - Assigning issues to users
 * - Managing labels and milestones
 * - Validating repository access and collaborators
 */

// Initialize Octokit client
let octokit = null;

/**
 * Initialize GitHub client with token
 */
export function initializeGitHub() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.warn('GITHUB_TOKEN not set. GitHub integration will be disabled.');
    return;
  }

  octokit = new Octokit({
    auth: token,
  });

  console.log('GitHub integration initialized');
}

/**
 * Get GitHub client instance
 */
function getGitHubClient() {
  if (!octokit) {
    throw new Error('GitHub client not initialized. Please set GITHUB_TOKEN environment variable.');
  }
  return octokit;
}

/**
 * Parse repository URL or owner/repo string
 * Supports formats:
 * - "owner/repo"
 * - "https://github.com/owner/repo"
 * - "https://github.com/owner/repo.git"
 */
export function parseRepoString(repoString) {
  if (!repoString) {
    return null;
  }

  // Handle URL format
  const urlMatch = repoString.match(/github\.com[/:]([^/]+)\/([^/.]+)(?:\.git)?/);
  if (urlMatch) {
    return {
      owner: urlMatch[1],
      repo: urlMatch[2],
    };
  }

  // Handle owner/repo format
  const parts = repoString.split('/');
  if (parts.length === 2) {
    return {
      owner: parts[0],
      repo: parts[1],
    };
  }

  return null;
}

/**
 * Check if repository exists and is accessible
 */
export async function validateRepository(owner, repo) {
  try {
    // Check if GitHub client is initialized
    if (!octokit) {
      return {
        valid: false,
        error: 'GitHub client not initialized. Please set GITHUB_TOKEN environment variable.',
      };
    }

    const client = getGitHubClient();
    const { data } = await client.repos.get({
      owner,
      repo,
    });
    return {
      valid: true,
      data: {
        fullName: data.full_name,
        private: data.private,
        defaultBranch: data.default_branch,
      },
    };
  } catch (error) {
    // Handle case where client is not initialized
    if (error.message && error.message.includes('GitHub client not initialized')) {
      return {
        valid: false,
        error: 'GitHub client not initialized. Please set GITHUB_TOKEN environment variable.',
      };
    }
    if (error.status === 404) {
      return {
        valid: false,
        error: 'Repository not found or not accessible',
      };
    }
    if (error.status === 403) {
      return {
        valid: false,
        error: 'Access denied to repository. Check token permissions.',
      };
    }
    return {
      valid: false,
      error: error.message || 'Failed to validate repository',
    };
  }
}

/**
 * Check if a user is a collaborator on the repository
 */
export async function checkCollaborator(owner, repo, username) {
  try {
    const client = getGitHubClient();
    const { status } = await client.repos.checkCollaborator({
      owner,
      repo,
      username,
    });

    return status === 204; // 204 means user is a collaborator
  } catch (error) {
    if (error.status === 404) {
      return false; // User is not a collaborator
    }
    throw error;
  }
}

/**
 * Get GitHub user by username
 */
export async function getGitHubUser(username) {
  try {
    // Check if GitHub client is initialized
    if (!octokit) {
      return {
        success: false,
        error: 'GitHub integration not configured. Please set GITHUB_TOKEN environment variable.',
      };
    }

    const client = getGitHubClient();
    const { data } = await client.users.getByUsername({
      username,
    });
    return {
      success: true,
      user: {
        login: data.login,
        id: data.id,
        name: data.name,
        email: data.email,
      },
    };
  } catch (error) {
    // Handle case where client is not initialized
    if (error.message && error.message.includes('GitHub client not initialized')) {
      return {
        success: false,
        error: 'GitHub integration not configured. Please set GITHUB_TOKEN environment variable.',
      };
    }
    if (error.status === 404) {
      return {
        success: false,
        error: `GitHub user "${username}" not found`,
      };
    }
    return {
      success: false,
      error: error.message || 'Failed to get GitHub user',
    };
  }
}

/**
 * Create a GitHub issue
 * 
 * @param {Object} options
 * @param {string} options.owner - Repository owner
 * @param {string} options.repo - Repository name
 * @param {string} options.title - Issue title
 * @param {string} options.body - Issue body/description
 * @param {string[]} options.labels - Labels to apply
 * @param {string} options.milestone - Milestone name or number
 * @param {string} options.assignee - GitHub username to assign issue to
 * @returns {Promise<Object>} Created issue data
 */
export async function createIssue({
  owner,
  repo,
  title,
  body,
  labels = [],
  milestone = null,
  assignee = null,
}) {
  try {
    const client = getGitHubClient();

    // Validate repository
    const repoValidation = await validateRepository(owner, repo);
    if (!repoValidation.valid) {
      throw new Error(`Repository validation failed: ${repoValidation.error}`);
    }

    // Build issue data
    const issueData = {
      owner,
      repo,
      title,
      body: body || '',
    };

    // Add labels if provided
    if (labels && labels.length > 0) {
      issueData.labels = labels;
    }

    // Add milestone if provided (can be number or name)
    if (milestone) {
      // Try to resolve milestone by name first
      if (isNaN(milestone)) {
        const milestones = await client.issues.listMilestones({
          owner,
          repo,
          state: 'open',
        });
        const milestoneObj = milestones.data.find((m) => m.title === milestone);
        if (milestoneObj) {
          issueData.milestone = milestoneObj.number;
        }
      } else {
        issueData.milestone = parseInt(milestone, 10);
      }
    }

    // Check assignee if provided
    if (assignee) {
      const isCollaborator = await checkCollaborator(owner, repo, assignee);
      if (!isCollaborator) {
        throw new Error(
          `User "${assignee}" is not a collaborator on repository "${owner}/${repo}". ` +
            'They must be added as a collaborator before they can be assigned issues.'
        );
      }
      issueData.assignees = [assignee];
    }

    // Create the issue
    const { data } = await client.issues.create(issueData);

    return {
      success: true,
      issue: {
        number: data.number,
        url: data.html_url,
        title: data.title,
        state: data.state,
        assignees: data.assignees.map((a) => a.login),
        labels: data.labels.map((l) => l.name),
        milestone: data.milestone ? data.milestone.title : null,
      },
    };
  } catch (error) {
    console.error('Error creating GitHub issue:', error);

    // Handle specific error cases
    if (error.status === 404) {
      return {
        success: false,
        error: 'Repository not found or not accessible',
      };
    }

    if (error.status === 403) {
      return {
        success: false,
        error: 'Access denied. Check that the GitHub token has the necessary permissions.',
      };
    }

    if (error.status === 422) {
      return {
        success: false,
        error: `Validation error: ${error.message}`,
      };
    }

    return {
      success: false,
      error: error.message || 'Failed to create GitHub issue',
    };
  }
}

/**
 * Update a GitHub issue
 */
export async function updateIssue({
  owner,
  repo,
  issueNumber,
  title,
  body,
  state,
  labels,
  milestone,
  assignees,
}) {
  try {
    const client = getGitHubClient();

    const updateData = {
      owner,
      repo,
      issue_number: issueNumber,
    };

    if (title !== undefined) updateData.title = title;
    if (body !== undefined) updateData.body = body;
    if (state !== undefined) updateData.state = state;
    if (labels !== undefined) updateData.labels = labels;
    if (milestone !== undefined) updateData.milestone = milestone;
    if (assignees !== undefined) updateData.assignees = assignees;

    const { data } = await client.issues.update(updateData);

    return {
      success: true,
      issue: {
        number: data.number,
        url: data.html_url,
        title: data.title,
        state: data.state,
      },
    };
  } catch (error) {
    console.error('Error updating GitHub issue:', error);
    return {
      success: false,
      error: error.message || 'Failed to update GitHub issue',
    };
  }
}

/**
 * Add a comment to a GitHub issue
 */
export async function addIssueComment({ owner, repo, issueNumber, body }) {
  try {
    const client = getGitHubClient();
    const { data } = await client.issues.createComment({
      owner,
      repo,
      issue_number: issueNumber,
      body,
    });

    return {
      success: true,
      comment: {
        id: data.id,
        url: data.html_url,
        body: data.body,
      },
    };
  } catch (error) {
    console.error('Error adding comment to GitHub issue:', error);
    return {
      success: false,
      error: error.message || 'Failed to add comment to GitHub issue',
    };
  }
}

/**
 * Get repository labels
 */
export async function getRepositoryLabels(owner, repo) {
  try {
    const client = getGitHubClient();
    const { data } = await client.issues.listLabelsForRepo({
      owner,
      repo,
    });

    return {
      success: true,
      labels: data.map((label) => ({
        name: label.name,
        color: label.color,
        description: label.description,
      })),
    };
  } catch (error) {
    console.error('Error getting repository labels:', error);
    return {
      success: false,
      error: error.message || 'Failed to get repository labels',
    };
  }
}

/**
 * Get repository milestones
 */
export async function getRepositoryMilestones(owner, repo) {
  try {
    const client = getGitHubClient();
    const { data } = await client.issues.listMilestones({
      owner,
      repo,
      state: 'open',
    });

    return {
      success: true,
      milestones: data.map((milestone) => ({
        number: milestone.number,
        title: milestone.title,
        description: milestone.description,
        dueOn: milestone.due_on,
      })),
    };
  } catch (error) {
    console.error('Error getting repository milestones:', error);
    return {
      success: false,
      error: error.message || 'Failed to get repository milestones',
    };
  }
}

