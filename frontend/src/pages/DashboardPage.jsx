import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  TrendingUp, Award, Clock, Target, Play, ChevronRight,
  BarChart2, Calendar, Zap
} from 'lucide-react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Area, AreaChart
} from 'recharts'
import { interviewAPI } from '../services/api'
import { useAuthStore } from '../store/authStore'
import { formatDistanceToNow } from 'date-fns'
import clsx from 'clsx'

const DOMAIN_LABELS = {
  software_dev: 'Software Dev',
  web_dev: 'Web Dev',
  ai_ml: 'AI / ML',
  hr: 'HR',
  aptitude: 'Aptitude',
}

const DOMAIN_COLORS = {
  software_dev: 'bg-brand-100 text-brand-700 dark:bg-brand-900/30 dark:text-brand-400',
  web_dev: 'bg-accent-100 text-accent-700 dark:bg-accent-900/30 dark:text-accent-400',
  ai_ml: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  hr: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  aptitude: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
}

const getRatingColor = (score) => {
  if (score >= 85) return 'text-success-500'
  if (score >= 70) return 'text-accent-500'
  if (score >= 55) return 'text-warning-500'
  return 'text-danger-500'
}

export default function DashboardPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [stats, setStats] = useState(null)
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const [statsRes, sessionsRes] = await Promise.all([
          interviewAPI.stats(),
          interviewAPI.list({ limit: 6, status: 'completed' }),
        ])
        setStats(statsRes.data)
        setSessions(sessionsRes.data.sessions || [])
      } catch (e) {
        console.error(e)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const statCards = [
    {
      label: 'Total Interviews',
      value: stats?.total_interviews ?? 0,
      icon: Target,
      color: 'text-brand-500',
      bg: 'bg-brand-500/10',
    },
    {
      label: 'Avg Score',
      value: stats?.avg_overall_score ? `${stats.avg_overall_score}%` : '—',
      icon: BarChart2,
      color: 'text-accent-500',
      bg: 'bg-accent-500/10',
    },
    {
      label: 'Best Score',
      value: stats?.best_score ? `${stats.best_score}%` : '—',
      icon: Award,
      color: 'text-success-500',
      bg: 'bg-success-500/10',
    },
    {
      label: 'Avg Technical',
      value: stats?.avg_technical_score ? `${stats.avg_technical_score}%` : '—',
      icon: Zap,
      color: 'text-warning-500',
      bg: 'bg-warning-500/10',
    },
  ]

  const chartData = stats?.recent_scores?.map((s) => ({
    date: new Date(s.date).toLocaleDateString('en', { month: 'short', day: 'numeric' }),
    score: Math.round(s.score || 0),
  })) || []

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
          Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'},{' '}
          <span className="text-gradient">{user?.full_name?.split(' ')[0] || 'there'} 👋</span>
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">
          Ready to practice? Your next interview awaits.
        </p>
      </motion.div>

      {/* CTA Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.1 }}
        className="relative overflow-hidden rounded-2xl bg-gradient-brand p-8 mb-8 shadow-brand"
      >
        <div className="absolute inset-0 bg-mesh" />
        <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <p className="text-white/70 text-sm font-medium mb-1">Ready to improve?</p>
            <h2 className="text-2xl md:text-3xl font-bold text-white">
              Start a New Interview Session
            </h2>
            <p className="text-white/70 mt-1">
              AI-generated questions, real-time feedback, instant scoring.
            </p>
          </div>
          <button
            id="start-interview-btn"
            onClick={() => navigate('/interview/setup')}
            className="flex-shrink-0 flex items-center gap-2 bg-white text-brand-700 font-bold px-6 py-3 rounded-xl hover:shadow-lg active:scale-95 transition-all"
          >
            <Play className="w-5 h-5 fill-brand-600" />
            Start Interview
          </button>
        </div>
      </motion.div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {statCards.map(({ label, value, icon: Icon, color, bg }, i) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 + i * 0.05 }}
            className="stat-card"
          >
            <div className={clsx('w-10 h-10 rounded-xl flex items-center justify-center', bg)}>
              <Icon className={clsx('w-5 h-5', color)} />
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
          </motion.div>
        ))}
      </div>

      {/* Chart + History */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Score trend chart */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
          className="glass-card p-6 lg:col-span-3"
        >
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Score Trends
              </h3>
              <p className="text-sm text-slate-500">Your performance over time</p>
            </div>
            <TrendingUp className="w-5 h-5 text-brand-500" />
          </div>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6172f3" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6172f3" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    background: '#1e293b',
                    border: '1px solid rgba(97,114,243,0.3)',
                    borderRadius: '12px',
                    color: '#f1f5f9',
                  }}
                />
                <Area type="monotone" dataKey="score" stroke="#6172f3" fill="url(#scoreGradient)" strokeWidth={2} dot={{ fill: '#6172f3', r: 4 }} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex flex-col items-center justify-center text-slate-400">
              <BarChart2 className="w-12 h-12 mb-3 opacity-30" />
              <p>Complete your first interview to see trends</p>
            </div>
          )}
        </motion.div>

        {/* Recent sessions */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.35 }}
          className="glass-card p-6 lg:col-span-2"
        >
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Recent</h3>
            <button
              onClick={() => navigate('/history')}
              className="text-sm text-brand-500 hover:text-brand-600 flex items-center gap-1"
            >
              View all <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-3">
            {sessions.length === 0 && !loading ? (
              <div className="text-center py-8 text-slate-400">
                <Calendar className="w-10 h-10 mb-2 mx-auto opacity-30" />
                <p className="text-sm">No interviews yet</p>
              </div>
            ) : (
              sessions.map((s) => (
                <button
                  key={s.id}
                  onClick={() => navigate(`/report/${s.id}`)}
                  className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-surface-800 transition-colors text-left"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={clsx('badge', DOMAIN_COLORS[s.domain])}>
                        {DOMAIN_LABELS[s.domain]}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      {formatDistanceToNow(new Date(s.created_at), { addSuffix: true })}
                    </p>
                  </div>
                  <span className={clsx('text-xl font-bold', getRatingColor(s.overall_score || 0))}>
                    {s.overall_score ? Math.round(s.overall_score) : '—'}
                  </span>
                </button>
              ))
            )}
          </div>
        </motion.div>
      </div>
    </div>
  )
}
