import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { Navigate } from 'react-router-dom';
import Button from '../components/Button.jsx';
import Input, { Select } from '../components/Input.jsx';
import { useToast } from '../components/Toast.jsx';

export default function Login() {
  const { user, login, signup } = useAuth();
  const { addToast } = useToast();
  const [isSignup, setIsSignup] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    email: '',
    password: '',
    name: '',
    role: 'MEMBER',
    githubUsername: ''
  });

  if (user) return <Navigate to="/dashboard" />;

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      if (isSignup) {
        // Trim GitHub username if provided
        const signupData = {
          ...form,
          githubUsername: form.githubUsername ? form.githubUsername.trim() : ''
        };
        await signup(signupData);
        addToast('Account created successfully!', 'success');
      } else {
        await login(form.email, form.password);
        addToast('Welcome back!', 'success');
      }
    } catch (e) {
      addToast(e.response?.data?.error || 'Authentication failed', 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 p-4">
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-purple-400 dark:bg-purple-900 rounded-full mix-blend-multiply dark:mix-blend-soft-light filter blur-3xl opacity-20 animate-blob"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-blue-400 dark:bg-blue-900 rounded-full mix-blend-multiply dark:mix-blend-soft-light filter blur-3xl opacity-20 animate-blob animation-delay-2000"></div>
      </div>

      <div className="w-full max-w-md relative">
        {/* Logo and Title */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl mb-4 shadow-lg">
            <span className="text-3xl font-bold text-white">OF</span>
          </div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-2">
            Welcome to OneFlow
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            {isSignup ? 'Create your account to get started' : 'Sign in to continue your work'}
          </p>
        </div>

        {/* Form Card */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            {isSignup && (
              <Input
                label="Full Name"
                placeholder="Enter your full name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            )}

            <Input
              label="Email Address"
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />

            <Input
              label="Password"
              type="password"
              placeholder="Enter your password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
              helperText={isSignup ? "Use 8+ characters with letters and numbers" : undefined}
            />

            {isSignup && (
              <>
                <Select
                  label="Role"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  required
                >
                  <option value="MEMBER">Team Member</option>
                  <option value="MANAGER">Manager</option>
                  <option value="SALES">Sales</option>
                  <option value="ADMIN">Administrator</option>
                </Select>

                <Input
                  label="GitHub Username"
                  placeholder="your-github-username"
                  value={form.githubUsername}
                  onChange={(e) => setForm({ ...form, githubUsername: e.target.value })}
                  helperText="Optional: Link your GitHub account for automatic issue assignment"
                />
              </>
            )}

            <Button
              type="submit"
              fullWidth
              loading={loading}
              size="lg"
              className="mt-6"
            >
              {isSignup ? 'Create Account' : 'Sign In'}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => {
                setIsSignup(!isSignup);
                setForm({
                  email: '',
                  password: '',
                  name: '',
                  role: 'MEMBER',
                  githubUsername: ''
                });
              }}
              className="text-sm text-blue-600 dark:text-blue-400 hover:underline font-medium"
            >
              {isSignup
                ? 'Already have an account? Sign in'
                : "Don't have an account? Sign up"}
            </button>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-sm text-gray-500 dark:text-gray-500 mt-8">
          By continuing, you agree to our Terms of Service and Privacy Policy
        </p>
      </div>
    </div>
  );
}

