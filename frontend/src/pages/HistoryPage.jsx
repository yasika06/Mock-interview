import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Calendar, Clock, Award, Trash2, ArrowRight, BookOpen,
  Filter, Search, Inbox, BarChart2, Zap, MessageSquare, AlertCircle
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import { interviewAPI } from '../services/api'
import { formatDistanceToNow, format } from 'date-fns'

const DOMAIN_LABELS = {
  software_dev: 'Software Dev',
  web_dev: 'Web Dev',
  ai_ml: 'AI / ML',
  hr: 'HR',
  aptitude: 'Aptitude',
}

const DOMAIN_COLORS = {
  software_dev: 'bg-brand-100 text-brand-700 dark:bg-brand-900/30 dark:text-brand-400 border border-brand-200 dark:border-brand-800',
  web_dev: 'bg-accent-100 text-accent-700 dark:bg-accent-900/30 dark:text-accent-400 border border-accent-200 dark:border-accent-800',
  ai_ml: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 border border-purple-200 dark:border-purple-800',
  hr: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border border-green-200 dark:border-green-800',
  aptitude: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400 border border-orange-200 dark:border-orange-800',
}

export default function HistoryPage() {
  const navigate = useNavigate()
  const [sessions, setSessions] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [filterDomain, setFilterDomain] = useState('all')

  useEffect(() => {
    loadSessions()
  }, [])

  const loadSessions = async () => {
    setLoading(true)
    try {
      const res = await interviewAPI.list({ limit: 50, status: 'completed' })
      setSessions(res.data.sessions || [])
      setTotal(res.data.total || 0)
    } catch (e) {
      console.error(e)
      toast.error('Failed to load interview history')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id, e) => {
    e.stopPropagation() // stop navigation trigger
    if (!window.confirm('Are you sure you want to delete this interview record? This action cannot be undone.')) {
      return
    }

    try {
      await interviewAPI.delete(id)
      setSessions(sessions.filter((s) => s.id !== id))
      toast.success('Interview session deleted')
    } catch (err) {
      console.error(err)
      toast.error('Failed to delete interview session')
    }
  }

  const getScoreColorClass = (score) => {
    if (score >= 85) return 'text-success-500'
    if (score >= 70) return 'text-accent-500'
    if (score >= 55) return 'text-warning-500'
    return 'text-danger-500'
  }

  const filteredSessions = filterDomain === 'all'
    ? sessions
    : sessions.filter((s) => s.domain === filterDomain)

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
            Interview <span className="text-gradient">History</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            Review your past mock interviews, scores, and areas of improvement.
          </p>
        </div>

        {/* Filter bar */}
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={filterDomain}
            onChange={(e) => setFilterDomain(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="all">All Domains</option>
            <option value="software_dev">Software Dev</option>
            <option value="web_dev">Web Dev</option>
            <option value="ai_ml">AI / ML</option>
            <option value="hr">HR</option>
            <option value="aptitude">Aptitude</option>
          </select>
        </div>
      </div>

      {/* Main List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-100 dark:bg-surface-800 animate-pulse border border-transparent" />
          ))}
        </div>
      ) : filteredSessions.length === 0 ? (
        <div className="glass-card p-12 text-center flex flex-col items-center justify-center max-w-md mx-auto">
          <Inbox className="w-16 h-16 text-slate-300 dark:text-slate-600 mb-4" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">No Interviews Found</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
            You haven't completed any mock interviews under this filter yet.
          </p>
          <button
            onClick={() => navigate('/interview/setup')}
            className="btn-brand"
          >
            Start First Interview
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSessions.map((session, index) => (
            <motion.div
              key={session.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              onClick={() => navigate(`/report/${session.id}`)}
              className="glass-card p-5 md:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 cursor-pointer hover:shadow-glow hover:border-brand-500/30 transition-all group"
            >
              {/* Domain & Date */}
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className={`badge ${DOMAIN_COLORS[session.domain]}`}>
                    {DOMAIN_LABELS[session.domain] || session.domain}
                  </span>
                  <span className="text-xs text-slate-400 capitalize bg-slate-100 dark:bg-surface-900 px-2.5 py-0.5 rounded-full border">
                    {session.difficulty}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-500 mt-2">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-brand-500" />
                    {format(new Date(session.created_at), 'MMM dd, yyyy')}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-brand-500" />
                    {session.total_questions} Questions
                  </span>
                </div>
              </div>

              {/* Scores breakdown */}
              <div className="flex items-center gap-6 self-stretch md:self-auto justify-between border-t md:border-t-0 pt-4 md:pt-0 border-slate-100 dark:border-slate-800">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className="px-3 border-r dark:border-slate-800">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tech</p>
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                      {session.technical_score ? `${Math.round(session.technical_score)}%` : '—'}
                    </p>
                  </div>
                  <div className="px-3 border-r dark:border-slate-800">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Comm</p>
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                      {session.communication_score ? `${Math.round(session.communication_score)}%` : '—'}
                    </p>
                  </div>
                  <div className="px-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Conf</p>
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                      {session.confidence_score ? `${Math.round(session.confidence_score)}%` : '—'}
                    </p>
                  </div>
                </div>

                {/* Overall Score */}
                <div className="text-center px-4">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Overall</p>
                  <p className={`text-2xl font-black ${getScoreColorClass(session.overall_score || 0)} mt-0.5`}>
                    {session.overall_score ? `${Math.round(session.overall_score)}%` : '—'}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => handleDelete(session.id, e)}
                    className="p-2.5 rounded-xl hover:bg-danger-500/10 text-slate-400 hover:text-danger-500 active:scale-95 transition-all"
                    title="Delete Interview Record"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                  <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-surface-900 group-hover:bg-brand-500 group-hover:text-white transition-all">
                    <ArrowRight className="w-5 h-5" />
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}
