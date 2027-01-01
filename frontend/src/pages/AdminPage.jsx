import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, Filter, Plus, Edit, Trash2, X, AlertCircle,
  HelpCircle, CheckCircle, Database, LayoutGrid, CheckCircle2
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import { questionAPI } from '../services/api'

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

export default function AdminPage() {
  const [questions, setQuestions] = useState([])
  const [loading, setLoading] = useState(true)

  // Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [filterDomain, setFilterDomain] = useState('all')
  const [filterDifficulty, setFilterDifficulty] = useState('all')

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalMode, setModalMode] = useState('create') // 'create' | 'edit'
  const [editingQuestion, setEditingQuestion] = useState(null)

  // Form Fields
  const [formDomain, setFormDomain] = useState('software_dev')
  const [formDifficulty, setFormDifficulty] = useState('medium')
  const [formText, setFormText] = useState('')
  const [formKeywords, setFormKeywords] = useState('')
  const [formFollowups, setFormFollowups] = useState('')

  useEffect(() => {
    loadQuestions()
  }, [])

  const loadQuestions = async () => {
    setLoading(true)
    try {
      const res = await questionAPI.list()
      setQuestions(res.data || [])
    } catch (e) {
      console.error(e)
      toast.error('Failed to load question bank')
    } finally {
      setLoading(false)
    }
  }

  const openCreateModal = () => {
    setModalMode('create')
    setFormDomain('software_dev')
    setFormDifficulty('medium')
    setFormText('')
    setFormKeywords('')
    setFormFollowups('')
    setEditingQuestion(null)
    setIsModalOpen(true)
  }

  const openEditModal = (q) => {
    setModalMode('edit')
    setEditingQuestion(q)
    setFormDomain(q.domain)
    setFormDifficulty(q.difficulty)
    setFormText(q.text)
    setFormKeywords(q.expected_keywords?.join(', ') || '')
    setFormFollowups(q.follow_ups?.join('\n') || '')
    setIsModalOpen(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!formText.trim()) {
      toast.error('Question text is required')
      return
    }

    const payload = {
      domain: formDomain,
      difficulty: formDifficulty,
      text: formText,
      expected_keywords: formKeywords
        .split(',')
        .map((k) => k.trim())
        .filter((k) => k.length > 0),
      follow_ups: formFollowups
        .split('\n')
        .map((f) => f.trim())
        .filter((f) => f.length > 0),
    }

    try {
      if (modalMode === 'create') {
        const res = await questionAPI.create(payload)
        setQuestions([res.data, ...questions])
        toast.success('Question added to database!')
      } else {
        const res = await questionAPI.update(editingQuestion.id, payload)
        setQuestions(questions.map((q) => (q.id === editingQuestion.id ? res.data : q)))
        toast.success('Question updated successfully!')
      }
      setIsModalOpen(false)
    } catch (err) {
      console.error(err)
      toast.error('Failed to save question. Please verify fields.')
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this question?')) {
      return
    }

    try {
      await questionAPI.delete(id)
      setQuestions(questions.filter((q) => q.id !== id))
      toast.success('Question deleted from bank')
    } catch (err) {
      console.error(err)
      toast.error('Failed to delete question')
    }
  }

  // Filter logic
  const filteredQuestions = questions.filter((q) => {
    const matchesSearch = q.text.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesDomain = filterDomain === 'all' || q.domain === filterDomain
    const matchesDiff = filterDifficulty === 'all' || q.difficulty === filterDifficulty
    return matchesSearch && matchesDomain && matchesDiff
  })

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Database className="w-8 h-8 text-brand-500" />
            Question <span className="text-gradient">Bank Admin</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            Manage the repository of mock interview questions and expected answers.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 btn-brand bg-gradient-brand text-white shadow-brand"
        >
          <Plus className="w-5 h-5" />
          Add Question
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="relative md:col-span-2">
          <Search className="absolute left-4 top-3.5 w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="Search questions..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input-field pl-12"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400 flex-shrink-0" />
          <select
            value={filterDomain}
            onChange={(e) => setFilterDomain(e.target.value)}
            className="input-field py-2.5"
          >
            <option value="all">All Domains</option>
            <option value="software_dev">Software Dev</option>
            <option value="web_dev">Web Dev</option>
            <option value="ai_ml">AI / ML</option>
            <option value="hr">HR</option>
            <option value="aptitude">Aptitude</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterDifficulty}
            onChange={(e) => setFilterDifficulty(e.target.value)}
            className="input-field py-2.5"
          >
            <option value="all">All Difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
      </div>

      {/* List Table */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 rounded-xl bg-slate-100 dark:bg-surface-800 animate-pulse" />
          ))}
        </div>
      ) : filteredQuestions.length === 0 ? (
        <div className="glass-card p-12 text-center text-slate-400">
          <HelpCircle className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>No questions found matching the selected filters.</p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-surface-900 border-b border-slate-100 dark:border-slate-800 text-slate-500 font-semibold text-xs tracking-wider uppercase">
                  <th className="p-4 pl-6">Domain / Difficulty</th>
                  <th className="p-4 w-3/5">Question Text</th>
                  <th className="p-4 text-center">Usage Count</th>
                  <th className="p-4 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredQuestions.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50/50 dark:hover:bg-surface-800/30 transition-colors">
                    <td className="p-4 pl-6 whitespace-nowrap">
                      <div className="flex flex-col gap-1.5 items-start">
                        <span className={`badge ${DOMAIN_COLORS[q.domain]}`}>
                          {DOMAIN_LABELS[q.domain] || q.domain}
                        </span>
                        <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wide bg-slate-100 dark:bg-surface-900 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-800">
                          {q.difficulty}
                        </span>
                      </div>
                    </td>
                    <td className="p-4 text-sm text-slate-800 dark:text-slate-200 font-medium">
                      <p className="line-clamp-2" title={q.text}>{q.text}</p>
                      {q.expected_keywords && q.expected_keywords.length > 0 && (
                        <p className="text-[11px] text-slate-400 mt-1">
                          Keywords: <span className="italic">{q.expected_keywords.join(', ')}</span>
                        </p>
                      )}
                    </td>
                    <td className="p-4 text-center font-bold text-slate-700 dark:text-slate-300 text-sm">
                      {q.usage_count}
                    </td>
                    <td className="p-4 pr-6 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEditModal(q)}
                          className="p-2 rounded-xl text-slate-400 hover:text-brand-500 hover:bg-brand-500/5 active:scale-95 transition-all"
                        >
                          <Edit className="w-4.5 h-4.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(q.id)}
                          className="p-2 rounded-xl text-slate-400 hover:text-danger-500 hover:bg-danger-500/5 active:scale-95 transition-all"
                        >
                          <Trash2 className="w-4.5 h-4.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal - Create/Edit Question */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="glass-card max-w-xl w-full p-6 md:p-8 flex flex-col max-h-[90vh] overflow-hidden relative"
            >
              <button
                onClick={() => setIsModalOpen(false)}
                className="absolute right-5 top-5 p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-surface-800 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>

              <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-6">
                {modalMode === 'create' ? 'Create New Question' : 'Edit Question'}
              </h2>

              <form onSubmit={handleSave} className="space-y-5 overflow-y-auto pr-1 flex-1">
                {/* Domain & Difficulty */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-400 uppercase">Domain</label>
                    <select
                      value={formDomain}
                      onChange={(e) => setFormDomain(e.target.value)}
                      className="input-field"
                    >
                      <option value="software_dev">Software Dev</option>
                      <option value="web_dev">Web Dev</option>
                      <option value="ai_ml">AI / ML</option>
                      <option value="hr">HR</option>
                      <option value="aptitude">Aptitude</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-400 uppercase">Difficulty</label>
                    <select
                      value={formDifficulty}
                      onChange={(e) => setFormDifficulty(e.target.value)}
                      className="input-field"
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                </div>

                {/* Text */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-400 uppercase">Question Text</label>
                  <textarea
                    rows={3}
                    placeholder="Enter the complete question prompt..."
                    value={formText}
                    onChange={(e) => setFormText(e.target.value)}
                    className="input-field"
                    required
                  />
                </div>

                {/* Expected Keywords */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-400 uppercase">Expected Keywords (comma-separated)</label>
                  <input
                    type="text"
                    placeholder="react, hooks, state, component"
                    value={formKeywords}
                    onChange={(e) => setFormKeywords(e.target.value)}
                    className="input-field"
                  />
                </div>

                {/* Follow Ups */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-400 uppercase">Follow-up Questions (one per line)</label>
                  <textarea
                    rows={3}
                    placeholder="How does X relate to Y?&#10;What are the performance trade-offs?"
                    value={formFollowups}
                    onChange={(e) => setFormFollowups(e.target.value)}
                    className="input-field"
                  />
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-3 pt-4 border-t dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="btn-ghost"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-brand"
                  >
                    Save Question
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
