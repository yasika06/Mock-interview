import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Award, TrendingUp, ThumbsUp, AlertCircle, FileText, ChevronRight,
  UserCheck, AlertTriangle, ArrowLeft, Download, ShieldCheck, Zap,
  MessageSquare, HelpCircle, CheckCircle2, RefreshCw
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import { reportAPI, analysisAPI, interviewAPI } from '../services/api'

const DOMAIN_LABELS = {
  software_dev: 'Software Dev',
  web_dev: 'Web Dev',
  ai_ml: 'AI / ML',
  hr: 'HR',
  aptitude: 'Aptitude',
}

export default function ReportPage() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const reportRef = useRef(null)

  const [report, setReport] = useState(null)
  const [answers, setAnswers] = useState([])
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    const loadReportData = async () => {
      try {
        const [reportRes, answersRes, sessionRes] = await Promise.all([
          reportAPI.get(sessionId),
          analysisAPI.getAnswers(sessionId),
          interviewAPI.get(sessionId),
        ])
        setReport(reportRes.data)
        setAnswers(answersRes.data)
        setSession(sessionRes.data)
      } catch (err) {
        console.error(err)
        toast.error('Failed to load report. Please generate it first.')
        navigate('/dashboard')
      } finally {
        setLoading(false)
      }
    }
    loadReportData()
  }, [sessionId, navigate])

  const handleExportPDF = async () => {
    setExporting(true)
    const loadToast = toast.loading('Generating PDF report...')

    try {
      const element = reportRef.current
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
      })

      const imgData = canvas.toDataURL('image/jpeg', 0.95)
      const pdf = new jsPDF('p', 'mm', 'a4')
      const imgWidth = 210
      const pageHeight = 297
      const imgHeight = (canvas.height * imgWidth) / canvas.width
      let heightLeft = imgHeight
      let position = 0

      // Add cover pages or multi-page support
      pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight)
      heightLeft -= pageHeight

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight
        pdf.addPage()
        pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight)
        heightLeft -= pageHeight
      }

      pdf.save(`Interview_Report_${sessionId}.pdf`)
      toast.dismiss(loadToast)
      toast.success('PDF downloaded successfully!')
    } catch (e) {
      console.error('PDF export failed:', e)
      toast.dismiss(loadToast)
      toast.error('Failed to generate PDF. Please try printing via browser.')
    } finally {
      setExporting(false)
    }
  }

  const getScoreColor = (score) => {
    if (score >= 85) return 'text-success-500 border-success-500'
    if (score >= 70) return 'text-accent-500 border-accent-500'
    if (score >= 55) return 'text-warning-500 border-warning-500'
    return 'text-danger-500 border-danger-500'
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center dark:bg-surface-950">
        <RefreshCw className="w-10 h-10 animate-spin text-brand-500 mb-2" />
        <p className="text-sm text-slate-500">Loading analysis results...</p>
      </div>
    )
  }

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Actions header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <button
          onClick={() => navigate('/dashboard')}
          className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </button>
        <button
          onClick={handleExportPDF}
          disabled={exporting}
          className="inline-flex items-center gap-2 btn-brand bg-gradient-brand text-white shadow-brand hover:shadow-glow"
        >
          <Download className="w-4 h-4" />
          {exporting ? 'Generating...' : 'Download PDF Report'}
        </button>
      </div>

      {/* Main Print Container */}
      <div ref={reportRef} className="space-y-8 bg-white dark:bg-surface-950 p-1 md:p-4 rounded-3xl">
        {/* Cover Section */}
        <section className="glass-card p-6 md:p-8 border-brand-500/20 bg-gradient-to-br from-brand-500/5 to-accent-500/5">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <span className="badge bg-brand-500/10 text-brand-700 dark:text-brand-400 border border-brand-400/20">
                {DOMAIN_LABELS[session.domain] || session.domain} Interview
              </span>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-white mt-2">
                Candidate Evaluation Report
              </h1>
              <p className="text-slate-500 dark:text-slate-400 mt-1">
                Completed on {new Date(report.generated_at).toLocaleDateString('en-US', { dateStyle: 'long' })}
              </p>
            </div>
            <div className="flex flex-col items-center p-4 bg-white dark:bg-surface-800 border dark:border-slate-700 rounded-2xl shadow-sm text-center">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">OVERALL RATING</span>
              <span className={`text-xl font-black ${getScoreColor(report.overall_score).split(' ')[0]}`}>
                {report.overall_rating.toUpperCase()}
              </span>
            </div>
          </div>
        </section>

        {/* Scores Overview Row */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {/* Main Dial */}
          <div className="glass-card p-6 flex flex-col items-center justify-center text-center">
            <span className="text-sm font-bold text-slate-400 mb-4">Overall Score</span>
            <div className={`score-circle ${getScoreColor(report.overall_score)}`}>
              {Math.round(report.overall_score)}%
            </div>
            <span className="text-xs text-slate-500 mt-4">Weighted performance summary</span>
          </div>

          {/* Technical dial */}
          <div className="glass-card p-6 flex flex-col items-center justify-center text-center">
            <span className="text-sm font-bold text-slate-400 mb-4">Technical Accuracy</span>
            <div className={`score-circle ${getScoreColor(report.technical_score)}`}>
              {Math.round(report.technical_score)}%
            </div>
            <span className="text-xs text-slate-500 mt-4">Answers correctness score</span>
          </div>

          {/* Communication dial */}
          <div className="glass-card p-6 flex flex-col items-center justify-center text-center">
            <span className="text-sm font-bold text-slate-400 mb-4">Communication Clarity</span>
            <div className={`score-circle ${getScoreColor(report.communication_score)}`}>
              {Math.round(report.communication_score)}%
            </div>
            <span className="text-xs text-slate-500 mt-4">Clarity and articulation</span>
          </div>

          {/* Confidence dial */}
          <div className="glass-card p-6 flex flex-col items-center justify-center text-center">
            <span className="text-sm font-bold text-slate-400 mb-4">Confidence Metric</span>
            <div className={`score-circle ${getScoreColor(report.confidence_score)}`}>
              {Math.round(report.confidence_score)}%
            </div>
            <span className="text-xs text-slate-500 mt-4">Gaze stability & vocal flow</span>
          </div>
        </div>

        {/* Attention Summary & Executive Overview */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Attention Stats */}
          <div className="glass-card p-6 flex flex-col justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-brand-500" />
                Attention & Gaze Metrics
              </h3>
              <div className="space-y-3.5">
                <div className="flex items-center justify-between border-b pb-2 dark:border-slate-800">
                  <span className="text-sm text-slate-500">Average Attention</span>
                  <span className="text-sm font-bold">
                    {session.attention_data?.avg_attention ? `${Math.round(session.attention_data.avg_attention * 100)}%` : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b pb-2 dark:border-slate-800">
                  <span className="text-sm text-slate-500">Eye Contact Lost Frames</span>
                  <span className="text-sm font-semibold text-warning-600">
                    {session.attention_data?.eye_contact_lost_frames ?? '0'}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b pb-2 dark:border-slate-800">
                  <span className="text-sm text-slate-500">No Face Detected Frames</span>
                  <span className="text-sm font-semibold text-danger-600">
                    {session.attention_data?.no_face_detected_frames ?? '0'}
                  </span>
                </div>
                <div className="flex items-center justify-between pb-1">
                  <span className="text-sm text-slate-500">Multiple Face Detections</span>
                  <span className="text-sm font-bold text-danger-600">
                    {session.attention_data?.multi_face_detected_frames ?? '0'}
                  </span>
                </div>
              </div>
            </div>
            {session.attention_data?.multi_face_detected_frames > 0 && (
              <div className="mt-4 p-3 bg-danger-500/10 border border-danger-500/20 text-danger-600 rounded-xl text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>Caution: Multiple faces were captured. This might affect security verification audits.</span>
              </div>
            )}
          </div>

          {/* AI Executive Summary */}
          <div className="glass-card p-6 lg:col-span-2 flex flex-col justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
                <Zap className="w-5 h-5 text-accent-500" />
                AI Executive Summary
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed italic">
                "{report.summary || 'Excellent performance overall. Showed strong capabilities in problem-solving and structured communication. Minor areas of improvement listed in technical and clarity points.'}"
              </p>
            </div>
          </div>
        </div>

        {/* Strengths & Improvements */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="glass-card p-6 border-success-500/15">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <ThumbsUp className="w-5 h-5 text-success-500" />
              Strengths
            </h3>
            <ul className="space-y-3">
              {report.strengths?.map((strength, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
                  <span className="text-success-500 mt-1 font-bold">✓</span>
                  <span>{strength}</span>
                </li>
              )) || (
                <li className="text-sm text-slate-400 italic">No specific strengths listed</li>
              )}
            </ul>
          </div>

          <div className="glass-card p-6 border-danger-500/15">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-warning-500" />
              Areas for Improvement
            </h3>
            <ul className="space-y-3">
              {report.improvements?.map((imp, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
                  <span className="text-warning-500 mt-1 font-bold">!</span>
                  <span>{imp}</span>
                </li>
              )) || (
                <li className="text-sm text-slate-400 italic">No specific areas for improvement listed</li>
              )}
            </ul>
          </div>
        </div>

        {/* Timeline of Questions & Answers */}
        <section className="space-y-6">
          <h3 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-brand-500" />
            Detailed Question & Answer Replay
          </h3>

          <div className="space-y-6">
            {answers.map((ans, i) => (
              <div key={ans.id} className="glass-card p-6 border border-slate-100 dark:border-slate-800/80">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4 pb-4 border-b dark:border-slate-800">
                  <div>
                    <span className="text-xs font-bold text-brand-500">QUESTION {i + 1}</span>
                    <h4 className="font-bold text-slate-900 dark:text-white mt-1">
                      {ans.question_text}
                    </h4>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-400 font-medium">Scores:</span>
                    <span className="text-xs font-bold bg-brand-500/10 text-brand-600 px-2 py-0.5 rounded border border-brand-400/20">
                      Tech: {ans.technical_score}%
                    </span>
                    <span className="text-xs font-bold bg-accent-500/10 text-accent-600 px-2 py-0.5 rounded border border-accent-400/20">
                      Comm: {ans.communication_score}%
                    </span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Candidate Transcript</span>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed italic bg-slate-50 dark:bg-surface-900/40 p-4 rounded-xl border mt-1">
                      "{ans.transcript || 'No transcript captured.'}"
                    </p>
                  </div>

                  {ans.ai_feedback?.detailed_feedback && (
                    <div>
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">AI feedback</span>
                      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mt-1">
                        {ans.ai_feedback.detailed_feedback}
                      </p>
                    </div>
                  )}

                  {ans.follow_up_question && (
                    <div className="p-3 bg-brand-500/5 border border-brand-500/10 rounded-xl flex items-start gap-2.5">
                      <HelpCircle className="w-5 h-5 text-brand-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <span className="text-xs font-bold text-brand-500">Recommended Follow-up Question</span>
                        <p className="text-sm text-slate-700 dark:text-slate-300 font-semibold mt-0.5">
                          {ans.follow_up_question}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
