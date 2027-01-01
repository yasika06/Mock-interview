import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import Webcam from 'react-webcam'
import {
  Mic, Square, Sparkles, AlertTriangle, Play, ChevronRight,
  Clock, Eye, UserCheck, Loader2, RefreshCw, Send, CheckCircle2
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import { useInterviewStore } from '../store/interviewStore'
import { analysisAPI, faceAPI, reportAPI, interviewAPI } from '../services/api'

export default function InterviewRoomPage() {
  const navigate = useNavigate()
  const {
    session,
    questions,
    currentIndex,
    goToNextQuestion,
    addAnswer,
    elapsedSeconds,
    incrementTimer,
  } = useInterviewStore()

  // Redirect if no active session
  useEffect(() => {
    if (!session || !questions || questions.length === 0) {
      toast.error('No active session found. Please set up an interview.')
      navigate('/interview/setup')
    }
  }, [session, questions, navigate])

  const currentQuestion = questions?.[currentIndex] || null

  // Timer logic
  useEffect(() => {
    const interval = setInterval(() => {
      incrementTimer()
    }, 1000)
    return () => clearInterval(interval)
  }, [incrementTimer])

  // Refs
  const webcamRef = useRef(null)
  const mediaRecorderRef = useRef(null)
  const audioChunksRef = useRef([])

  // States
  const [isRecording, setIsRecording] = useState(false)
  const [audioUrl, setAudioUrl] = useState(null)
  const [audioBlob, setAudioBlob] = useState(null)
  const [transcript, setTranscript] = useState('')
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [isEvaluating, setIsEvaluating] = useState(false)
  const [isEditingTranscript, setIsEditingTranscript] = useState(false)

  // Face Tracking States
  const [faceCount, setFaceCount] = useState(1)
  const [attentionScore, setAttentionScore] = useState(1.0)
  const [eyeContact, setEyeContact] = useState(true)
  const [faceWarning, setFaceWarning] = useState(null)
  const [gazeHistory, setGazeHistory] = useState([]) // For calculating final summary

  // Webcam screenshot interval for face detection
  useEffect(() => {
    if (!session) return

    const interval = setInterval(async () => {
      if (webcamRef.current) {
        try {
          const imageSrc = webcamRef.current.getScreenshot()
          if (imageSrc) {
            // strip data URL prefix (data:image/jpeg;base64,...)
            const base64Str = imageSrc.split(',')[1]
            const res = await faceAPI.detect(base64Str)
            const { face_count, attention_score, eye_contact, warning } = res.data

            setFaceCount(face_count)
            setAttentionScore(attention_score)
            setEyeContact(eye_contact)
            setFaceWarning(warning)

            // Save history for reporting
            setGazeHistory((prev) => [...prev, { face_count, attention_score, eye_contact }])
          }
        } catch (e) {
          console.error('Face detection failed:', e)
        }
      }
    }, 3000) // every 3 seconds

    return () => clearInterval(interval)
  }, [session])

  // Recording Functions
  const startRecording = async () => {
    audioChunksRef.current = []
    setTranscript('')
    setAudioUrl(null)
    setAudioBlob(null)

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' })

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data)
        }
      }

      recorder.onstop = async () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
        setAudioBlob(blob)
        setAudioUrl(URL.createObjectURL(blob))
        
        // Transcribe automatically
        await handleTranscribe(blob)
      }

      mediaRecorderRef.current = recorder
      recorder.start()
      setIsRecording(true)
      toast.success('Recording started...')
    } catch (err) {
      console.error('Audio recording failed:', err)
      toast.error('Failed to access microphone. Please check permissions.')
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      // Stop the mic tracks
      mediaRecorderRef.current.stream.getTracks().forEach((track) => track.stop())
      setIsRecording(false)
      toast.success('Recording stopped. Transcribing...')
    }
  }

  const handleTranscribe = async (blob) => {
    setIsTranscribing(true)
    const formData = new FormData()
    formData.append('audio', blob, 'answer.webm')

    try {
      const res = await analysisAPI.transcribe(formData)
      setTranscript(res.data.transcript)
      toast.success('Speech-to-text complete!')
    } catch (err) {
      console.error(err)
      toast.error('Failed to transcribe audio. You can type your answer manually.')
    } finally {
      setIsTranscribing(false)
    }
  }

  const handleSubmit = async () => {
    if (!transcript.trim()) {
      toast.error('Please record or enter an answer before submitting.')
      return
    }

    setIsEvaluating(true)
    try {
      // 1. Save and evaluate answer
      const answerRes = await analysisAPI.saveAnswer({
        session_id: session.id,
        question_text: currentQuestion.text,
        question_index: currentIndex,
        transcript: transcript,
        duration_seconds: elapsedSeconds, // approximate duration
      })

      addAnswer(answerRes.data)
      toast.success('Answer evaluated successfully!')

      // Reset recording states for next question
      setTranscript('')
      setAudioUrl(null)
      setAudioBlob(null)

      // 2. Check if last question
      const isLast = currentIndex === questions.length - 1
      if (isLast) {
        const loadToast = toast.loading('Finalizing interview and generating scoring report...')
        
        // Update session attention summary
        const avgAttention = gazeHistory.length > 0
          ? gazeHistory.reduce((sum, h) => sum + h.attention_score, 0) / gazeHistory.length
          : 1.0
        
        const countNoFace = gazeHistory.filter((h) => h.face_count === 0).length
        const countMultiFace = gazeHistory.filter((h) => h.face_count > 1).length
        const countLookingAway = gazeHistory.filter((h) => h.face_count === 1 && !h.eye_contact).length

        await interviewAPI.update(session.id, {
          status: 'completed',
          attention_data: {
            avg_attention: round(avgAttention, 2),
            no_face_detected_frames: countNoFace,
            multi_face_detected_frames: countMultiFace,
            eye_contact_lost_frames: countLookingAway,
            total_checks: gazeHistory.length
          }
        })

        // Generate report
        await reportAPI.generate(session.id)
        
        toast.dismiss(loadToast)
        toast.success('Report generated!')
        navigate(`/report/${session.id}`)
      } else {
        // Update current index in backend
        await interviewAPI.update(session.id, {
          current_question_index: currentIndex + 1
        })
        goToNextQuestion()
      }
    } catch (error) {
      console.error(error)
      toast.error(error.response?.data?.detail || 'Evaluation failed. Please try again.')
    } finally {
      setIsEvaluating(false)
    }
  }

  const round = (num, decimals) => {
    return Math.round(num * Math.pow(10, decimals)) / Math.pow(10, decimals)
  }

  // Format timer
  const formatTime = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0')
    const s = (secs % 60).toString().padStart(2, '0')
    return `${m}:${s}`
  }

  if (!session || !currentQuestion) {
    return (
      <div className="min-h-screen flex items-center justify-center dark:bg-surface-950">
        <Loader2 className="w-10 h-10 animate-spin text-brand-500" />
      </div>
    )
  }

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto relative">
      {/* Loading Evaluation Overlay */}
      <AnimatePresence>
        {isEvaluating && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-surface-950/80 backdrop-blur-md text-white p-6"
          >
            <div className="glass-card max-w-md w-full p-8 text-center border-brand-500/30 flex flex-col items-center">
              <Loader2 className="w-16 h-16 animate-spin text-brand-500 mb-6" />
              <h3 className="text-xl font-bold mb-2">Analyzing Your Response</h3>
              <p className="text-sm text-slate-400 mb-6">
                Our AI model is evaluating your technical accuracy, clarity of communication, and confidence level. This will take just a few seconds...
              </p>
              <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                <div className="bg-brand-500 h-full w-2/3 rounded-full animate-pulse" />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Info */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <span className="text-xs font-bold bg-brand-500/10 text-brand-600 dark:text-brand-400 px-3 py-1 rounded-full border border-brand-400/20">
            {session.domain.toUpperCase()} SESSION
          </span>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5">
            Question {currentIndex + 1} <span className="text-slate-400">of {questions.length}</span>
          </h1>
        </div>
        <div className="flex items-center gap-4">
          {/* Global timer */}
          <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 dark:bg-surface-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
            <Clock className="w-5 h-5 text-brand-500" />
            <span className="font-mono font-bold">{formatTime(elapsedSeconds)}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column - Webcam & Attention Tracking */}
        <div className="lg:col-span-5 space-y-6">
          <div className={`glass-card p-4 overflow-hidden border-2 transition-colors relative ${
            faceCount === 0 || faceCount > 1 || !eyeContact
              ? 'border-danger-500 bg-danger-500/5'
              : 'border-success-500/50 bg-success-500/5'
          }`}>
            <h3 className="text-sm font-bold text-slate-500 dark:text-slate-400 mb-2.5 flex items-center justify-between">
              <span>Webcam Monitoring Feed</span>
              <span className={`badge ${
                faceCount === 1 && eyeContact
                  ? 'bg-success-100 text-success-700 dark:bg-success-900/30 dark:text-success-400'
                  : 'bg-danger-100 text-danger-700 dark:bg-danger-900/30 dark:text-danger-400'
              }`}>
                {faceCount === 1 && eyeContact ? 'Tracking Stable' : 'Attention Warning'}
              </span>
            </h3>

            {/* Webcam video component */}
            <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-slate-800">
              <Webcam
                ref={webcamRef}
                audio={false}
                screenshotFormat="image/jpeg"
                className="w-full h-full object-cover transform -scale-x-100"
              />

              {/* Warning overlays */}
              <AnimatePresence>
                {faceCount === 0 && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center p-4 text-center"
                  >
                    <AlertTriangle className="w-12 h-12 text-danger-500 mb-2 animate-bounce" />
                    <p className="text-white font-bold">No Face Detected</p>
                    <p className="text-xs text-slate-400 mt-1">Please sit in front of the camera so we can verify your session.</p>
                  </motion.div>
                )}

                {faceCount > 1 && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center p-4 text-center"
                  >
                    <AlertTriangle className="w-12 h-12 text-danger-500 mb-2 animate-bounce" />
                    <p className="text-white font-bold">Multiple Faces Detected</p>
                    <p className="text-xs text-slate-400 mt-1">Ensure only one candidate is visible during the interview.</p>
                  </motion.div>
                )}

                {faceCount === 1 && !eyeContact && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-x-0 bottom-0 bg-danger-500/90 text-white py-2 text-center text-xs font-semibold backdrop-blur-sm"
                  >
                    ⚠️ Gaze deviation detected! Please maintain eye contact.
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* AI Attention Stats */}
            <div className="grid grid-cols-2 gap-3 mt-4">
              <div className="p-3 bg-white dark:bg-surface-900 border border-slate-100 dark:border-slate-800 rounded-xl flex items-center gap-3">
                <div className="p-2 rounded-lg bg-brand-500/10 text-brand-500">
                  <Eye className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs text-slate-400">Eye Contact</p>
                  <p className={`text-sm font-bold ${eyeContact ? 'text-success-500' : 'text-danger-500'}`}>
                    {eyeContact ? 'Direct' : 'Away'}
                  </p>
                </div>
              </div>

              <div className="p-3 bg-white dark:bg-surface-900 border border-slate-100 dark:border-slate-800 rounded-xl flex items-center gap-3">
                <div className="p-2 rounded-lg bg-accent-500/10 text-accent-500">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs text-slate-400">Attention Score</p>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {Math.round(attentionScore * 100)}%
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column - Question, Recording, Submission */}
        <div className="lg:col-span-7 space-y-6">
          {/* Question Box */}
          <div className="glass-card p-6 min-h-[160px] flex flex-col justify-between border-brand-500/20 relative overflow-hidden">
            <div className="absolute right-0 top-0 w-24 h-24 bg-brand-500/5 rounded-bl-full pointer-events-none" />
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-brand-600 dark:text-brand-400 mb-3">
                <Sparkles className="w-4 h-4" />
                AI INTERVIEWER QUESTION
              </div>
              <h2 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white leading-relaxed">
                {currentQuestion.text}
              </h2>
            </div>
            {currentQuestion.expected_keywords && currentQuestion.expected_keywords.length > 0 && (
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs text-slate-400 font-semibold mb-1.5">Suggested Keywords:</p>
                <div className="flex flex-wrap gap-1.5">
                  {currentQuestion.expected_keywords.slice(0, 4).map((kw) => (
                    <span key={kw} className="text-xs bg-slate-100 dark:bg-surface-900 text-slate-500 px-2 py-0.5 rounded border">
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Recording & Input Controls */}
          <div className="glass-card p-6">
            <h3 className="text-sm font-bold text-slate-500 dark:text-slate-400 mb-4">
              Your Answer Response
            </h3>

            {/* Waveform Visualization (Simulated or Active) */}
            {isRecording && (
              <div className="flex items-center justify-center gap-1 h-12 mb-6 bg-brand-500/5 rounded-xl border border-brand-500/10">
                <div className="waveform-bar h-6" style={{ animationDelay: '0.1s' }} />
                <div className="waveform-bar h-8" style={{ animationDelay: '0.2s' }} />
                <div className="waveform-bar h-4" style={{ animationDelay: '0.3s' }} />
                <div className="waveform-bar h-10" style={{ animationDelay: '0.4s' }} />
                <div className="waveform-bar h-6" style={{ animationDelay: '0.5s' }} />
                <div className="waveform-bar h-8" style={{ animationDelay: '0.6s' }} />
                <div className="waveform-bar h-5" style={{ animationDelay: '0.7s' }} />
                <span className="text-xs font-semibold text-brand-600 dark:text-brand-400 ml-4 animate-pulse">
                  Recording audio...
                </span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-3 mb-6">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startRecording}
                  disabled={isTranscribing}
                  className="flex items-center gap-2 btn-brand bg-gradient-brand text-white px-5 py-3"
                >
                  <Mic className="w-5 h-5" />
                  Record Answer
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="flex items-center gap-2 btn-danger bg-danger-600 text-white px-5 py-3 hover:bg-danger-700"
                >
                  <Square className="w-5 h-5 fill-white" />
                  Stop Recording
                </button>
              )}

              {audioUrl && !isRecording && (
                <button
                  type="button"
                  onClick={() => handleTranscribe(audioBlob)}
                  disabled={isTranscribing}
                  className="flex items-center gap-2 btn-outline px-4 py-3"
                >
                  <RefreshCw className={`w-4 h-4 ${isTranscribing ? 'animate-spin' : ''}`} />
                  Re-transcribe
                </button>
              )}
            </div>

            {/* Transcript Panel */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400">SPEECH TRANSCRIPT</span>
                {transcript && (
                  <button
                    onClick={() => setIsEditingTranscript(!isEditingTranscript)}
                    className="text-xs text-brand-500 hover:text-brand-600 font-semibold"
                  >
                    {isEditingTranscript ? 'Done Editing' : 'Edit Transcript'}
                  </button>
                )}
              </div>

              {isTranscribing ? (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-900 text-center text-sm text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-brand-500" />
                  Transcribing your audio using AI Whisper...
                </div>
              ) : isEditingTranscript ? (
                <textarea
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  className="w-full h-32 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  placeholder="Type or correct your answer transcript here..."
                />
              ) : (
                <div className="p-4 min-h-[100px] max-h-[160px] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-900 text-sm text-slate-700 dark:text-slate-300 leading-relaxed italic">
                  {transcript || 'Click "Record Answer" above, speak your response, then click stop. You can edit the text here if needed before submitting.'}
                </div>
              )}

              {/* Submit Button */}
              <button
                type="button"
                id="submit-answer-btn"
                onClick={handleSubmit}
                disabled={isTranscribing || isRecording || !transcript.trim()}
                className="w-full flex items-center justify-center gap-2 btn-brand py-3.5 text-lg shadow-brand"
              >
                <Send className="w-5 h-5" />
                {currentIndex === questions.length - 1 ? 'Submit & Finish Interview' : 'Submit & Next Question'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
