import { create } from 'zustand'

export const useInterviewStore = create((set, get) => ({
  // Session state
  session: null,
  questions: [],
  currentIndex: 0,
  answers: [],
  
  // Recording state
  isRecording: false,
  transcript: '',
  audioBlob: null,
  
  // Timer
  elapsedSeconds: 0,
  questionStartTime: null,
  
  // Face detection
  faceStatus: {
    faceCount: 0,
    attentionScore: 1,
    eyeContact: true,
    warning: null,
  },
  
  // UI state
  phase: 'idle', // idle | setup | ready | interview | reviewing | completed
  isEvaluating: false,
  
  setSession: (session) => set({ session }),
  setQuestions: (questions) => set({ questions }),
  setPhase: (phase) => set({ phase }),
  setIsRecording: (isRecording) => set({ isRecording }),
  setTranscript: (transcript) => set({ transcript }),
  setAudioBlob: (audioBlob) => set({ audioBlob }),
  setIsEvaluating: (isEvaluating) => set({ isEvaluating }),
  
  setFaceStatus: (faceStatus) => set({ faceStatus }),
  
  incrementTimer: () =>
    set((state) => ({ elapsedSeconds: state.elapsedSeconds + 1 })),
  
  goToNextQuestion: () => {
    const { currentIndex, questions } = get()
    if (currentIndex < questions.length - 1) {
      set({
        currentIndex: currentIndex + 1,
        transcript: '',
        audioBlob: null,
        isRecording: false,
        questionStartTime: Date.now(),
      })
      return true
    }
    return false
  },
  
  addAnswer: (answer) =>
    set((state) => ({ answers: [...state.answers, answer] })),
  
  reset: () =>
    set({
      session: null,
      questions: [],
      currentIndex: 0,
      answers: [],
      isRecording: false,
      transcript: '',
      audioBlob: null,
      elapsedSeconds: 0,
      questionStartTime: null,
      phase: 'idle',
      isEvaluating: false,
      faceStatus: { faceCount: 0, attentionScore: 1, eyeContact: true, warning: null },
    }),
    
  currentQuestion: () => {
    const { questions, currentIndex } = get()
    return questions[currentIndex] || null
  },
  
  isLastQuestion: () => {
    const { questions, currentIndex } = get()
    return currentIndex === questions.length - 1
  },
}))
