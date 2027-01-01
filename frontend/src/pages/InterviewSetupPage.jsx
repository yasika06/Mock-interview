import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import Webcam from 'react-webcam'
import {
  Code2, Globe, Brain, Users, HelpCircle, ShieldCheck,
  Video, Mic, CameraOff, AlertTriangle, Play, Sparkles
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import { interviewAPI, questionAPI } from '../services/api'
import { useInterviewStore } from '../store/interviewStore'

const DOMAINS = [
  {
    id: 'software_dev',
    title: 'Software Development',
    description: 'Algorithms, Data Structures, OOP, and System Design concepts.',
    icon: Code2,
    color: 'border-brand-400 text-brand-600 dark:text-brand-400 bg-brand-500/5',
  },
  {
    id: 'web_dev',
    title: 'Web Development',
    description: 'React, Javascript, CSS, HTML, HTTP, and browser APIs.',
    icon: Globe,
    color: 'border-accent-400 text-accent-600 dark:text-accent-400 bg-accent-500/5',
  },
  {
    id: 'ai_ml',
    title: 'AI / Machine Learning',
    description: 'Neural networks, math, preprocessing, models, and deep learning.',
    icon: Brain,
    color: 'border-purple-400 text-purple-600 dark:text-purple-400 bg-purple-500/5',
  },
  {
    id: 'hr',
    title: 'Human Resources (HR)',
    description: 'Behavioral, teamwork, conflict resolution, and leadership skills.',
    icon: Users,
    color: 'border-green-400 text-green-600 dark:text-green-400 bg-green-500/5',
  },
  {
    id: 'aptitude',
    title: 'Aptitude & Logic',
    description: 'Problem-solving, logical reasoning, and quantitative puzzles.',
    icon: HelpCircle,
    color: 'border-orange-400 text-orange-600 dark:text-orange-400 bg-orange-500/5',
  },
]

const DIFFICULTIES = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
  { id: 'mixed', label: 'Mixed' },
]

const COUNTS = [5, 10, 15]

export default function InterviewSetupPage() {
  const navigate = useNavigate()
  const resetInterview = useInterviewStore((state) => state.reset)
  const setSession = useInterviewStore((state) => state.setSession)
  const setQuestions = useInterviewStore((state) => state.setQuestions)
  const setPhase = useInterviewStore((state) => state.setPhase)

  // Setup Form State
  const [selectedDomain, setSelectedDomain] = useState('software_dev')
  const [selectedDifficulty, setSelectedDifficulty] = useState('medium')
  const [questionCount, setQuestionCount] = useState(5)

  // Hardware Checks State
  const [cameraAccess, setCameraAccess] = useState(null) // null = checking, true = success, false = failed
  const [micAccess, setMicAccess] = useState(null)
  const [starting, setStarting] = useState(false)

  // Reset store state on mount
  useEffect(() => {
    resetInterview()
  }, [resetInterview])

  // Request permissions on mount
  useEffect(() => {
    checkDevices()
  }, [])

  const checkDevices = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      setCameraAccess(true)
      setMicAccess(true)
      // Stop stream tracks immediately to release hardware
      stream.getTracks().forEach((track) => track.stop())
    } catch (err) {
      console.error('Device access error:', err)
      setCameraAccess(false)
      setMicAccess(false)
      toast.error('Camera or Microphone access denied. Please grant permissions to proceed.')
    }
  }

  const handleStart = async () => {
    if (!cameraAccess || !micAccess) {
      toast.error('Please allow camera and microphone access to proceed.')
      return
    }

    setStarting(true)
    const loadToast = toast.loading('Initializing session & generating questions...')

    try {
      // 1. Create interview session
      const sessionRes = await interviewAPI.create({
        domain: selectedDomain,
        difficulty: selectedDifficulty,
        total_questions: questionCount,
      })

      // 2. Fetch/Generate questions
      const questionRes = await questionAPI.generate({
        domain: selectedDomain,
        difficulty: selectedDifficulty,
        count: questionCount,
      })

      if (!questionRes.data || questionRes.data.length === 0) {
        throw new Error('Failed to generate questions. Please try again.')
      }

      // 3. Set interview store state
      setSession(sessionRes.data)
      setQuestions(questionRes.data)
      setPhase('ready')

      toast.dismiss(loadToast)
      toast.success('Interview session is ready!')
      
      // Navigate to the room page
      navigate('/interview/room')
    } catch (error) {
      console.error(error)
      toast.dismiss(loadToast)
      toast.error(error.response?.data?.detail || error.message || 'An error occurred during setup.')
    } finally {
      setStarting(false)
    }
  }

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
          Configure Your <span className="text-gradient">Interview Session</span>
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">
          Select your settings, test your camera and audio, and start when you are ready.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column - Setup Form */}
        <div className="lg:col-span-8 space-y-8">
          {/* Domain Selection */}
          <section className="glass-card p-6">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-brand-500" />
              1. Select Domain
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {DOMAINS.map((domain) => {
                const Icon = domain.icon
                const isSelected = selectedDomain === domain.id
                return (
                  <button
                    key={domain.id}
                    onClick={() => setSelectedDomain(domain.id)}
                    className={`flex items-start gap-4 p-4 rounded-xl border text-left transition-all ${
                      isSelected
                        ? `${domain.color} border-brand-500 ring-2 ring-brand-500/20`
                        : 'border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-surface-800/40 hover:bg-slate-50 dark:hover:bg-surface-800/80'
                    }`}
                  >
                    <div className={`p-3 rounded-lg border ${isSelected ? 'border-brand-500 bg-brand-500/10' : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-surface-900'}`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-white">
                        {domain.title}
                      </h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        {domain.description}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>

          {/* Difficulty & Count */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="glass-card p-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4">
                2. Difficulty
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {DIFFICULTIES.map((diff) => {
                  const isSelected = selectedDifficulty === diff.id
                  return (
                    <button
                      key={diff.id}
                      onClick={() => setSelectedDifficulty(diff.id)}
                      className={`py-3 rounded-xl border font-semibold text-sm transition-all ${
                        isSelected
                          ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400 ring-2 ring-brand-500/20'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-surface-800/50 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {diff.label}
                    </button>
                  )
                })}
              </div>
            </section>

            <section className="glass-card p-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4">
                3. Number of Questions
              </h2>
              <div className="grid grid-cols-3 gap-2">
                {COUNTS.map((count) => {
                  const isSelected = questionCount === count
                  return (
                    <button
                      key={count}
                      onClick={() => setQuestionCount(count)}
                      className={`py-3 rounded-xl border font-bold text-lg transition-all ${
                        isSelected
                          ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400 ring-2 ring-brand-500/20'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-surface-800/50 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {count}
                    </button>
                  )
                })}
              </div>
            </section>
          </div>

          {/* Guidelines & Rules Accordion */}
          <section className="glass-card p-6">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-success-500" />
              Interview Rules & Code of Conduct
            </h2>
            <ul className="space-y-3 text-slate-600 dark:text-slate-300 text-sm">
              <li className="flex items-start gap-2">
                <span className="text-brand-500 mt-1">•</span>
                <span><strong>Stay in frame:</strong> Our eye-contact and attention tracking AI requires your full face to be visible. Try to align yourself in the center of the camera box.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-brand-500 mt-1">•</span>
                <span><strong>Keep eye contact:</strong> Avoid looking away for long periods (e.g. looking at a second screen or down). Constant distraction will reduce your communication/confidence score.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-brand-500 mt-1">•</span>
                <span><strong>Single candidate:</strong> Make sure no other people are in the camera view. If multiple faces are detected, a warning will show and affect the report integrity.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-brand-500 mt-1">•</span>
                <span><strong>Speak clearly:</strong> Use a headset or stand close to the microphone. Speak in full sentences, articulate your thoughts, and click the microphone button to start/stop recording.</span>
              </li>
            </ul>
          </section>
        </div>

        {/* Right Column - Device Check & Start Button */}
        <div className="lg:col-span-4 space-y-6">
          <section className="glass-card p-6 flex flex-col h-full justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4">
                Device Configuration
              </h2>

              {/* Webcam Preview Container */}
              <div className="relative aspect-video rounded-xl bg-slate-950 overflow-hidden mb-6 border border-slate-200 dark:border-slate-800 flex items-center justify-center">
                {cameraAccess ? (
                  <Webcam
                    audio={false}
                    className="w-full h-full object-cover rounded-xl"
                  />
                ) : cameraAccess === false ? (
                  <div className="text-center p-4">
                    <CameraOff className="w-12 h-12 text-slate-600 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-danger-500">Camera access disabled</p>
                    <p className="text-xs text-slate-500 mt-1">Please update browser permissions and refresh.</p>
                  </div>
                ) : (
                  <div className="animate-pulse flex flex-col items-center">
                    <Video className="w-8 h-8 text-slate-600 mb-2" />
                    <p className="text-xs text-slate-500">Loading webcam stream...</p>
                  </div>
                )}
              </div>

              {/* Device Checkboxes */}
              <div className="space-y-3 mb-8">
                <div className={`flex items-center justify-between p-3 rounded-xl border ${cameraAccess ? 'border-success-200 bg-success-500/5 dark:border-success-900/30' : 'border-slate-200 dark:border-slate-800'}`}>
                  <div className="flex items-center gap-3">
                    <Video className={`w-5 h-5 ${cameraAccess ? 'text-success-500' : 'text-slate-400'}`} />
                    <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">Camera Status</span>
                  </div>
                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${cameraAccess ? 'bg-success-100 text-success-700 dark:bg-success-900/30 dark:text-success-400' : 'bg-danger-100 text-danger-700 dark:bg-danger-900/30 dark:text-danger-400'}`}>
                    {cameraAccess ? 'ACTIVE' : 'INACTIVE'}
                  </span>
                </div>

                <div className={`flex items-center justify-between p-3 rounded-xl border ${micAccess ? 'border-success-200 bg-success-500/5 dark:border-success-900/30' : 'border-slate-200 dark:border-slate-800'}`}>
                  <div className="flex items-center gap-3">
                    <Mic className={`w-5 h-5 ${micAccess ? 'text-success-500' : 'text-slate-400'}`} />
                    <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">Microphone Status</span>
                  </div>
                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${micAccess ? 'bg-success-100 text-success-700 dark:bg-success-900/30 dark:text-success-400' : 'bg-danger-100 text-danger-700 dark:bg-danger-900/30 dark:text-danger-400'}`}>
                    {micAccess ? 'ACTIVE' : 'INACTIVE'}
                  </span>
                </div>
              </div>
            </div>

            {/* Start Button */}
            <div className="space-y-3">
              {(!cameraAccess || !micAccess) && (
                <button
                  type="button"
                  onClick={checkDevices}
                  className="w-full flex items-center justify-center gap-2 btn-outline"
                >
                  <AlertTriangle className="w-5 h-5" />
                  Retry Permissions Check
                </button>
              )}
              <button
                type="button"
                id="launch-interview-btn"
                disabled={starting || !cameraAccess || !micAccess}
                onClick={handleStart}
                className="w-full flex items-center justify-center gap-2 btn-brand py-3.5 text-lg"
              >
                <Play className="w-5 h-5 fill-white" />
                {starting ? 'Generating Questions...' : 'Start Interview'}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
