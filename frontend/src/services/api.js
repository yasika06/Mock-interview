import axios from 'axios'
import { useAuthStore } from '../store/authStore'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Handle 401 — try refresh then logout
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      const { refreshToken, setAuth, logout } = useAuthStore.getState()
      if (refreshToken) {
        try {
          const res = await axios.post(`${API_BASE_URL}/auth/refresh`, { refresh_token: refreshToken })
          const { access_token, refresh_token, user } = res.data
          setAuth(user, access_token, refresh_token)
          original.headers.Authorization = `Bearer ${access_token}`
          return api(original)
        } catch {
          logout()
        }
      } else {
        logout()
      }
    }
    return Promise.reject(error)
  }
)

// Auth
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
  googleLogin: () => api.get('/auth/google'),
  refresh: (refreshToken) => api.post('/auth/refresh', { refresh_token: refreshToken }),
}

// Interviews
export const interviewAPI = {
  create: (data) => api.post('/interviews/', data),
  list: (params) => api.get('/interviews/', { params }),
  get: (id) => api.get(`/interviews/${id}`),
  update: (id, data) => api.patch(`/interviews/${id}`, data),
  delete: (id) => api.delete(`/interviews/${id}`),
  stats: () => api.get('/interviews/stats/summary'),
}

// Questions
export const questionAPI = {
  generate: (data) => api.post('/questions/generate', data),
  followup: (data) => api.post('/questions/followup', data),
  list: (params) => api.get('/questions/', { params }),
  create: (data) => api.post('/questions/', data),
  update: (id, data) => api.put(`/questions/${id}`, data),
  delete: (id) => api.delete(`/questions/${id}`),
}

// Analysis
export const analysisAPI = {
  transcribe: (formData) =>
    api.post('/analysis/transcribe', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  evaluate: (data) => api.post('/analysis/evaluate', data),
  saveAnswer: (data) => api.post('/analysis/answers', data),
  getAnswers: (sessionId) => api.get(`/analysis/answers/${sessionId}`),
}

// Face detection
export const faceAPI = {
  detect: (imageBase64) => api.post('/face/detect', { image: imageBase64 }),
}

// Reports
export const reportAPI = {
  generate: (sessionId) => api.post(`/reports/${sessionId}/generate`),
  get: (sessionId) => api.get(`/reports/${sessionId}`),
}

export default api
