import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../components/Button.jsx';
import logo from '../assets/logo.png';

export default function Landing() {
  const navigate = useNavigate();
  const [isVisible, setIsVisible] = useState({});

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            setIsVisible(prev => ({ ...prev, [entry.target.id]: true }));
          }
        });
      },
      { threshold: 0.1 }
    );

    document.querySelectorAll('[id^="section-"]').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-b from-gray-950 via-black to-gray-950">
      {/* Large animated gradient orbs with modern movement */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-1/2 -right-1/4 w-[1000px] h-[1000px] bg-gradient-to-br from-purple-600/30 via-violet-500/20 to-transparent rounded-full blur-3xl animate-blob"></div>
        <div className="absolute -bottom-1/2 -left-1/4 w-[1200px] h-[1200px] bg-gradient-to-tr from-blue-600/25 via-indigo-500/20 to-transparent rounded-full blur-3xl animate-blob animation-delay-2000"></div>
        <div className="absolute top-1/3 right-1/3 w-[800px] h-[800px] bg-gradient-to-br from-pink-500/20 via-purple-500/15 to-transparent rounded-full blur-3xl animate-blob animation-delay-4000"></div>
      </div>

      {/* Animated geometric shapes floating */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-20 left-10 w-64 h-64 border-2 border-purple-500/20 rounded-3xl rotate-12 animate-float" style={{ animationDuration: '20s' }}></div>
        <div className="absolute bottom-20 right-10 w-80 h-80 border-2 border-blue-500/20 rounded-full animate-float animation-delay-2000" style={{ animationDuration: '25s' }}></div>
        <div className="absolute top-1/3 right-20 w-48 h-48 border-2 border-indigo-500/20 rotate-45 animate-float animation-delay-4000" style={{ animationDuration: '18s' }}></div>
        <div className="absolute bottom-1/3 left-20 w-56 h-56 border-2 border-pink-500/20 rounded-2xl -rotate-12 animate-float" style={{ animationDuration: '22s' }}></div>
      </div>

      {/* Animated gradient mesh with depth */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(139,92,246,0.05)_2px,transparent_2px),linear-gradient(90deg,rgba(139,92,246,0.05)_2px,transparent_2px)] bg-[size:100px_100px] [mask-image:radial-gradient(ellipse_80%_60%_at_50%_50%,black,transparent)] animate-pulse" style={{ animationDuration: '8s' }}></div>
      </div>

      {/* Large floating gradient circles with glow */}
      <div className="absolute inset-0 pointer-events-none">
        <div
          className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full animate-float-slow"
          style={{
            background: 'radial-gradient(circle, rgba(168, 85, 247, 0.15), transparent 70%)',
            boxShadow: '0 0 100px rgba(168, 85, 247, 0.3)',
            animationDuration: '25s',
          }}
        ></div>
        <div
          className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] rounded-full animate-float-slow animation-delay-2000"
          style={{
            background: 'radial-gradient(circle, rgba(99, 102, 241, 0.15), transparent 70%)',
            boxShadow: '0 0 120px rgba(99, 102, 241, 0.3)',
            animationDuration: '30s',
          }}
        ></div>
        <div
          className="absolute top-1/2 left-1/2 w-[450px] h-[450px] rounded-full animate-float-slow animation-delay-4000"
          style={{
            background: 'radial-gradient(circle, rgba(236, 72, 153, 0.12), transparent 70%)',
            boxShadow: '0 0 110px rgba(236, 72, 153, 0.25)',
            animationDuration: '28s',
            transform: 'translate(-50%, -50%)',
          }}
        ></div>
      </div>

      {/* Animated gradient waves */}
      <div className="absolute inset-0 opacity-30">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-purple-500 to-transparent animate-shimmer"></div>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-blue-500 to-transparent animate-shimmer animation-delay-2000"></div>
        <div className="absolute top-1/2 left-0 right-0 h-px bg-gradient-to-r from-transparent via-pink-500/50 to-transparent animate-shimmer animation-delay-4000"></div>
      </div>

      {/* Floating glass cards with depth */}
      <div className="absolute inset-0 pointer-events-none opacity-40">
        {[...Array(8)].map((_, i) => (
          <div
            key={i}
            className="absolute backdrop-blur-md bg-gradient-to-br from-white/10 to-white/5 border border-white/20 shadow-2xl animate-float"
            style={{
              top: `${5 + (i * 12)}%`,
              left: `${3 + (i * 11)}%`,
              width: `${120 + Math.random() * 80}px`,
              height: `${120 + Math.random() * 80}px`,
              borderRadius: `${20 + Math.random() * 30}px`,
              animationDelay: `${i * 1.5}s`,
              animationDuration: `${15 + i * 2}s`,
              transform: `rotate(${i * 20}deg)`,
            }}
          ></div>
        ))}
      </div>

      {/* Dynamic particle system */}
      <div className="absolute inset-0 pointer-events-none">
        {[...Array(20)].map((_, i) => (
          <div
            key={i}
            className="absolute animate-float-slow"
            style={{
              top: `${Math.random() * 100}%`,
              left: `${Math.random() * 100}%`,
              animationDelay: `${i * 0.5}s`,
              animationDuration: `${18 + Math.random() * 8}s`,
            }}
          >
            <div
              className="w-3 h-3 rounded-full"
              style={{
                background: `radial-gradient(circle, ${
                  ['rgba(168, 85, 247, 0.9)', 'rgba(99, 102, 241, 0.9)', 'rgba(59, 130, 246, 0.9)', 'rgba(236, 72, 153, 0.9)'][i % 4]
                }, transparent)`,
                boxShadow: `0 0 30px ${
                  ['rgba(168, 85, 247, 0.6)', 'rgba(99, 102, 241, 0.6)', 'rgba(59, 130, 246, 0.6)', 'rgba(236, 72, 153, 0.6)'][i % 4]
                }`,
              }}
            ></div>
          </div>
        ))}
      </div>

      {/* Radial spotlight with pulse */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(139,92,246,0.2),transparent_50%)] animate-pulse" style={{ animationDuration: '8s' }}></div>

      {/* Secondary spotlight */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_70%,rgba(99,102,241,0.15),transparent_50%)] animate-pulse animation-delay-4000" style={{ animationDuration: '10s' }}></div>

      {/* Main content - Hero Section */}
      <section className="relative z-10 min-h-screen flex items-center justify-center px-4 md:px-8 pt-20">
        <div className="max-w-7xl w-full">
          <div className="text-center space-y-12">
            {/* Logo with enhanced glow */}
            <div className="flex justify-center mb-8">
              <div className="relative group">
                <div className="absolute -inset-8 bg-gradient-to-r from-purple-600 via-violet-600 to-purple-600 rounded-full opacity-20 blur-3xl group-hover:opacity-30 transition-opacity duration-500"></div>
                <div className="relative">
                  <img
                    src={logo}
                    alt="OneFloww Logo"
                    className="w-48 h-48 md:w-56 md:h-56 lg:w-64 lg:h-64 object-contain drop-shadow-2xl animate-float group-hover:scale-110 transition-transform duration-500"
                    style={{ filter: 'drop-shadow(0 0 30px rgba(168, 85, 247, 0.4))' }}
                  />
                </div>
              </div>
            </div>

            {/* Main headline */}
            <div className="space-y-8">
              <h1 className="text-7xl md:text-8xl lg:text-9xl font-black leading-none">
                <span className="block bg-gradient-to-r from-white via-blue-100 to-white bg-clip-text text-transparent animate-slideIn">
                  OneFloww
                </span>
              </h1>

              <div className="space-y-4 max-w-4xl mx-auto">
                <p className="text-2xl md:text-4xl lg:text-5xl font-bold text-white/90 animate-slideIn animation-delay-200">
                  Next-Gen Project Management
                </p>
                <p className="text-lg md:text-xl lg:text-2xl text-gray-400 leading-relaxed max-w-3xl mx-auto animate-slideIn animation-delay-400">
                  Streamline workflows, track time intelligently, and control finances — all in one stunning platform designed for modern teams
                </p>
              </div>
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-6 justify-center items-center pt-8 animate-slideIn animation-delay-600">
              <Button
                size="lg"
                onClick={() => navigate('/login')}
                className="group relative overflow-hidden bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:via-indigo-500 hover:to-purple-500 text-white px-12 py-6 text-xl font-bold shadow-2xl shadow-blue-600/50 hover:shadow-blue-500/70 transform hover:scale-110 transition-all duration-300 rounded-2xl border border-blue-400/30"
              >
                <span className="relative z-10 flex items-center gap-3">
                  Get Started Free
                  <svg className="w-6 h-6 group-hover:translate-x-2 transition-transform duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                  </svg>
                </span>
                <div className="absolute inset-0 bg-gradient-to-r from-purple-600 to-blue-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              </Button>

              <Button
                size="lg"
                onClick={() => navigate('/login')}
                className="backdrop-blur-xl bg-white/5 hover:bg-white/10 border-2 border-white/20 hover:border-white/40 text-white px-12 py-6 text-xl font-bold hover:scale-110 transition-all duration-300 rounded-2xl shadow-lg"
              >
                Sign In
              </Button>
            </div>

            {/* Scroll indicator */}
            <div className="pt-16 animate-slideIn animation-delay-800">
              <div className="flex flex-col items-center gap-3 text-gray-500 animate-bounce">
                <span className="text-sm font-medium tracking-wider uppercase">Explore Features</span>
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Highlights Section */}
      <section id="section-features" className="relative z-10 py-32 px-4 md:px-8">
        <div className={`max-w-7xl mx-auto transition-all duration-1000 ${isVisible['section-features'] ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-20'}`}>
          {/* Section Header */}
          <div className="text-center mb-20">
            <h2 className="text-5xl md:text-7xl font-black mb-6">
              <span className="bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent">
                Everything You Need
              </span>
            </h2>
            <p className="text-xl md:text-2xl text-gray-400 max-w-3xl mx-auto">
              Powerful features designed to transform the way you work
            </p>
          </div>

          {/* Feature Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                ),
                title: 'Smart Projects',
                description: 'AI-powered project organization with intelligent task routing and budget tracking',
                gradient: 'from-blue-500 to-blue-600',
                delay: '0ms'
              },
              {
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                ),
                title: 'Time Intelligence',
                description: 'Automated time tracking with productivity insights and billable hours optimization',
                gradient: 'from-indigo-500 to-indigo-600',
                delay: '200ms'
              },
              {
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                ),
                title: 'Financial Control',
                description: 'Real-time expense tracking, invoicing automation, and comprehensive financial reports',
                gradient: 'from-purple-500 to-purple-600',
                delay: '400ms'
              },
              {
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                ),
                title: 'Advanced Analytics',
                description: 'Data-driven insights with customizable dashboards and predictive performance metrics',
                gradient: 'from-pink-500 to-pink-600',
                delay: '600ms'
              }
            ].map((feature, idx) => (
              <div
                key={idx}
                className="group relative p-8 rounded-3xl bg-gradient-to-b from-white/5 to-white/[0.02] border border-white/10 hover:border-white/30 backdrop-blur-sm transition-all duration-500 hover:scale-105 hover:shadow-2xl hover:shadow-blue-500/20 cursor-pointer"
                style={{ animationDelay: feature.delay }}
              >
                <div className="absolute inset-0 rounded-3xl bg-gradient-to-b from-blue-500/10 to-purple-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>

                <div className="relative z-10">
                  <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${feature.gradient} flex items-center justify-center mb-6 group-hover:scale-110 group-hover:rotate-3 transition-all duration-500 shadow-lg`}>
                    <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {feature.icon}
                    </svg>
                  </div>
                  <h3 className="text-xl font-bold text-white mb-3 group-hover:text-blue-400 transition-colors">
                    {feature.title}
                  </h3>
                  <p className="text-sm text-gray-400 leading-relaxed">
                    {feature.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Demo / Integration Section */}
      <section id="section-integrations" className="relative z-10 py-32 px-4 md:px-8">
        <div className={`max-w-7xl mx-auto transition-all duration-1000 ${isVisible['section-integrations'] ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-20'}`}>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            {/* Left: Text Content */}
            <div className="space-y-8">
              <div>
                <h2 className="text-4xl md:text-6xl font-black mb-6">
                  <span className="bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent">
                    Seamless Integrations
                  </span>
                </h2>
                <p className="text-xl text-gray-400 leading-relaxed">
                  Connect with your favorite tools and automate workflows across platforms
                </p>
              </div>

              <div className="space-y-4">
                {[
                  { name: 'Slack', icon: '💬', desc: 'Real-time notifications and team collaboration' },
                  { name: 'GitHub', icon: '⚡', desc: 'Auto-create issues from tasks and commits' },
                  { name: 'QuickBooks', icon: '💰', desc: 'Automated financial data sync' },
                  { name: 'Real-time Dashboard', icon: '📊', desc: 'Live metrics and performance tracking' }
                ].map((integration, idx) => (
                  <div
                    key={idx}
                    className="group p-6 rounded-2xl bg-gradient-to-b from-white/5 to-white/[0.02] border border-white/10 hover:border-indigo-500/50 backdrop-blur-sm transition-all duration-300 hover:scale-105 cursor-pointer"
                  >
                    <div className="flex items-center gap-4">
                      <div className="text-4xl group-hover:scale-125 transition-transform duration-300">
                        {integration.icon}
                      </div>
                      <div className="flex-1">
                        <h4 className="text-lg font-bold text-white mb-1">
                          {integration.name}
                        </h4>
                        <p className="text-sm text-gray-400">
                          {integration.desc}
                        </p>
                      </div>
                      <svg className="w-6 h-6 text-indigo-400 group-hover:translate-x-2 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                      </svg>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Visual Demo */}
            <div className="relative">
              <div className="p-8 rounded-3xl bg-gradient-to-b from-white/10 to-white/5 border border-white/10 backdrop-blur-xl shadow-2xl">
                {/* Mock Dashboard Preview */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between mb-6">
                    <div className="h-8 w-32 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-lg"></div>
                    <div className="flex gap-2">
                      <div className="h-8 w-8 bg-white/10 rounded-lg"></div>
                      <div className="h-8 w-8 bg-white/10 rounded-lg"></div>
                    </div>
                  </div>

                  {[...Array(3)].map((_, i) => (
                    <div
                      key={i}
                      className="p-4 rounded-xl bg-white/5 border border-white/10 animate-pulse"
                      style={{ animationDelay: `${i * 200}ms` }}
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 bg-gradient-to-br from-indigo-400 to-purple-500 rounded-lg"></div>
                        <div className="flex-1 space-y-2">
                          <div className="h-3 bg-white/20 rounded w-3/4"></div>
                          <div className="h-2 bg-white/10 rounded w-1/2"></div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="absolute -inset-4 bg-gradient-to-r from-blue-500/20 via-indigo-500/20 to-purple-600/20 rounded-3xl blur-3xl -z-10"></div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats & Testimonials Section */}
      <section id="section-stats" className="relative z-10 py-32 px-4 md:px-8">
        <div className={`max-w-7xl mx-auto transition-all duration-1000 ${isVisible['section-stats'] ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-20'}`}>
          {/* Stats Counter */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mb-20">
            {[
              { value: '500+', label: 'Active Projects', gradient: 'from-blue-500 to-blue-600' },
              { value: '50K+', label: 'Hours Tracked', gradient: 'from-indigo-500 to-indigo-600' },
              { value: '4.9★', label: 'User Rating', gradient: 'from-purple-500 to-purple-600' },
              { value: '99.9%', label: 'Uptime SLA', gradient: 'from-pink-500 to-pink-600' }
            ].map((stat, idx) => (
              <div
                key={idx}
                className="group p-8 rounded-3xl bg-gradient-to-b from-white/5 to-white/[0.02] border border-white/10 hover:border-white/30 backdrop-blur-sm transition-all duration-300 hover:scale-110 text-center"
              >
                <div className={`text-4xl md:text-6xl font-black bg-gradient-to-r ${stat.gradient} bg-clip-text text-transparent mb-2 group-hover:scale-110 transition-transform`}>
                  {stat.value}
                </div>
                <div className="text-sm text-gray-400 font-medium uppercase tracking-wider">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>

          {/* Role-based Access Showcase */}
          <div className="text-center space-y-8">
            <h3 className="text-3xl md:text-5xl font-black text-white">
              Built for Every Team Member
            </h3>
            <div className="flex justify-center items-center gap-6 flex-wrap">
              <div className="inline-flex items-center gap-4 px-8 py-6 rounded-3xl bg-gradient-to-b from-white/10 to-white/5 border border-white/20 backdrop-blur-xl shadow-2xl">
                <div className="flex -space-x-4">
                  {[
                    { color: 'from-red-500 to-pink-500', letter: 'A', name: 'Admin' },
                    { color: 'from-blue-500 to-indigo-500', letter: 'M', name: 'Manager' },
                    { color: 'from-green-500 to-emerald-500', letter: 'S', name: 'Sales' },
                    { color: 'from-purple-500 to-violet-500', letter: 'E', name: 'Employee' }
                  ].map((role, i) => (
                    <div
                      key={i}
                      className={`w-14 h-14 rounded-full bg-gradient-to-br ${role.color} border-4 border-black flex items-center justify-center text-white text-lg font-black shadow-xl hover:scale-125 hover:z-10 transition-transform duration-300 cursor-pointer`}
                      title={role.name}
                    >
                      {role.letter}
                    </div>
                  ))}
                </div>
                <div className="border-l-2 border-white/30 h-10"></div>
                <span className="text-xl font-bold text-white">
                  Role-Based Permissions
                </span>
              </div>
            </div>
            <p className="text-gray-400 text-lg max-w-2xl mx-auto">
              Intelligent access control tailored to each team member's responsibilities
            </p>
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section id="section-cta" className="relative z-10 py-32 px-4 md:px-8 mb-24">
        <div className={`max-w-5xl mx-auto transition-all duration-1000 ${isVisible['section-cta'] ? 'opacity-100 scale-100' : 'opacity-0 scale-95'}`}>
          <div className="relative p-16 md:p-20 rounded-3xl bg-gradient-to-br from-blue-600/20 via-indigo-600/20 to-purple-600/20 border border-white/20 backdrop-blur-xl shadow-2xl overflow-hidden">
            {/* Animated gradient background */}
            <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-purple-500/10 animate-gradient"></div>

            <div className="relative z-10 text-center space-y-10">
              <h2 className="text-5xl md:text-7xl font-black">
                <span className="bg-gradient-to-r from-white via-blue-100 to-white bg-clip-text text-transparent">
                  Ready to Transform Your Workflow?
                </span>
              </h2>
              <p className="text-xl md:text-2xl text-gray-300 max-w-2xl mx-auto">
                Join hundreds of teams already managing smarter with OneFloww
              </p>

              <div className="flex flex-col sm:flex-row gap-6 justify-center items-center pt-8">
                <Button
                  size="lg"
                  onClick={() => navigate('/login')}
                  className="group relative overflow-hidden bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:via-indigo-500 hover:to-purple-500 text-white px-16 py-7 text-2xl font-black shadow-2xl hover:shadow-white/50 transform hover:scale-110 transition-all duration-300 rounded-2xl"
                >
                  <span className="relative z-10 flex items-center gap-3">
                    Start Free Today
                    <svg className="w-7 h-7 group-hover:translate-x-2 transition-transform duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                    </svg>
                  </span>
                </Button>
              </div>

              <div className="text-sm text-gray-400 pt-6">
                <p>No credit card required • 14-day free trial • Cancel anytime</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

