import React from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../components/Button.jsx';

export default function Landing() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-blue-900 dark:to-purple-900">
      {/* Animated background blobs */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-purple-400 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-blue-400 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-2000"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-indigo-400 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-4000"></div>
      </div>

      {/* Water ripple effect overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-white/5 to-transparent pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.1),transparent_50%)] animate-pulse"></div>
      </div>

      {/* Main content */}
      <div className="relative z-10 min-h-screen flex items-center justify-center p-4">
        {/* Glassmorphism card */}
        <div className="glass-card max-w-5xl w-full p-8 md:p-12 lg:p-16 rounded-3xl backdrop-blur-2xl bg-white/30 dark:bg-gray-900/30 border border-white/20 shadow-2xl animate-fadeIn">
          <div className="text-center space-y-8">
            {/* Logo/Icon */}
            <div className="flex justify-center">
              <div className="relative">
                <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-blue-500 via-indigo-600 to-purple-600 flex items-center justify-center shadow-xl animate-float">
                  <svg className="w-14 h-14 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
                <div className="absolute -inset-2 bg-gradient-to-r from-blue-500 to-purple-600 rounded-2xl opacity-20 blur-xl animate-pulse"></div>
              </div>
            </div>

            {/* Title */}
            <div className="space-y-4">
              <h1 className="text-5xl md:text-7xl font-bold bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 dark:from-blue-400 dark:via-indigo-400 dark:to-purple-400 bg-clip-text text-transparent animate-slideIn">
                OneFloww
              </h1>
              <p className="text-xl md:text-2xl text-gray-700 dark:text-gray-300 font-medium animate-slideIn animation-delay-200">
                Streamline Your Project Management
              </p>
              <p className="text-base md:text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto animate-slideIn animation-delay-400">
                Powerful project management, time tracking, and financial oversight - all in one beautiful platform
              </p>
            </div>

            {/* Feature highlights */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 py-8 animate-slideIn animation-delay-600">
              <div className="glass-card p-6 rounded-xl backdrop-blur-xl bg-white/20 dark:bg-gray-800/20 border border-white/10 hover:border-white/30 transition-all duration-300 hover:scale-105 group">
                <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-2">Project Management</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">Organize and track projects with powerful tools</p>
              </div>

              <div className="glass-card p-6 rounded-xl backdrop-blur-xl bg-white/20 dark:bg-gray-800/20 border border-white/10 hover:border-white/30 transition-all duration-300 hover:scale-105 group">
                <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-indigo-500 to-indigo-600 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-2">Time Tracking</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">Log hours and track productivity effortlessly</p>
              </div>

              <div className="glass-card p-6 rounded-xl backdrop-blur-xl bg-white/20 dark:bg-gray-800/20 border border-white/10 hover:border-white/30 transition-all duration-300 hover:scale-105 group">
                <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-purple-500 to-purple-600 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-2">Financial Control</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">Manage budgets, expenses, and invoices</p>
              </div>
            </div>

            {/* Role-based access info */}
            <div className="space-y-4 animate-slideIn animation-delay-800">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/40 dark:bg-gray-800/40 backdrop-blur-xl border border-white/20">
                <div className="flex -space-x-2">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-red-500 to-pink-500 border-2 border-white flex items-center justify-center text-white text-xs font-bold">A</div>
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-500 border-2 border-white flex items-center justify-center text-white text-xs font-bold">M</div>
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-green-500 to-emerald-500 border-2 border-white flex items-center justify-center text-white text-xs font-bold">S</div>
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-violet-500 border-2 border-white flex items-center justify-center text-white text-xs font-bold">E</div>
                </div>
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Admin · Manager · Sales · Employee
                </span>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Role-based access control for your entire team
              </p>
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center pt-8 animate-slideIn animation-delay-1000">
              <Button
                size="lg"
                onClick={() => navigate('/login')}
                className="group relative overflow-hidden bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:via-indigo-700 hover:to-purple-700 text-white px-8 py-4 text-lg font-semibold shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300"
              >
                <span className="relative z-10 flex items-center gap-2">
                  Get Started
                  <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                  </svg>
                </span>
                <div className="absolute inset-0 bg-gradient-to-r from-purple-600 to-blue-600 opacity-0 group-hover:opacity-100 transition-opacity"></div>
              </Button>

              <Button
                size="lg"
                variant="outline"
                onClick={() => navigate('/login')}
                className="backdrop-blur-xl bg-white/10 dark:bg-gray-800/10 border-2 border-white/30 hover:bg-white/20 dark:hover:bg-gray-800/20 text-gray-800 dark:text-gray-200 px-8 py-4 text-lg font-semibold hover:scale-105 transition-all duration-300"
              >
                Sign In
              </Button>
            </div>

            {/* Footer text */}
            <div className="pt-8 text-sm text-gray-500 dark:text-gray-400 animate-slideIn animation-delay-1200">
              <p>Already have an account? <button onClick={() => navigate('/login')} className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium">Sign in here</button></p>
            </div>
          </div>
        </div>
      </div>

      {/* Floating particles */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-2 h-2 bg-blue-400 rounded-full opacity-60 animate-float"></div>
        <div className="absolute top-3/4 left-3/4 w-3 h-3 bg-purple-400 rounded-full opacity-60 animate-float animation-delay-2000"></div>
        <div className="absolute top-1/2 right-1/4 w-2 h-2 bg-indigo-400 rounded-full opacity-60 animate-float animation-delay-4000"></div>
        <div className="absolute bottom-1/4 left-1/2 w-3 h-3 bg-blue-300 rounded-full opacity-60 animate-float animation-delay-1000"></div>
      </div>
    </div>
  );
}
