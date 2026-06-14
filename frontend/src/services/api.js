import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 120000,
  headers: { 'Content-Type': 'application/json' },
})

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('seo_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Handle auth errors
api.interceptors.response.use(
  (res) => res,
  (err) => {
    // Check if the request was for login or register
    const isAuthRequest = err.config.url.includes('/auth/login') || err.config.url.includes('/auth/register')

    if (err.response?.status === 401 && !isAuthRequest) {
      localStorage.removeItem('seo_token')
      localStorage.removeItem('seo_user')
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  }
)

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
  updateProfile: (data) => api.put('/auth/profile', data),
  updatePassword: (data) => api.put('/auth/password', data),
}

export const analyseAPI = {
  analyse:      (url) => api.post('/analyse', { url }),
  compare:      (url1, url2) => api.post('/analyse/compare', { url1, url2 }),
  bulkAnalyse:  (urls) => api.post('/analyse/bulk', { urls }),
  searchUrls:   (query) => api.post('/analyse/search-urls', { query }),
  getById:      (id) => api.get(`/analyse/${id}`),
  deleteById:   (id) => api.delete(`/analyse/${id}`),
  history:      (page = 1, limit = 50) => api.get(`/analyse/history?page=${page}&limit=${limit}`),
  stats:        () => api.get('/analyse/stats/overview'),
  trend:        () => api.get('/analyse/stats/trend'),
  forecast:     () => api.get('/analyse/stats/forecast'),
  aiKeywords:   (id) => api.post(`/analyse/${id}/ai-keywords`),
}

export const chatAPI = {
  send: (message, history = [], context = null) =>
    api.post('/chat', { message, history, context }),
}

export const aiFeaturesAPI = {
  aiVisibility:       (id)              => api.post(`/ai-features/ai-visibility/${id}`),
  contentGap:         (id, competitorId) => api.post(`/ai-features/content-gap/${id}`, { competitorId }),
  rewrite:            (id)              => api.post(`/ai-features/rewrite/${id}`),
  metaGenerator:      (id)              => api.post(`/ai-features/meta-generator/${id}`),
  internalLinks:      (id)              => api.post(`/ai-features/internal-links/${id}`),
  aiOverview:         (id)              => api.post(`/ai-features/ai-overview/${id}`),
  entitySEO:          (id)              => api.post(`/ai-features/entity-seo/${id}`),
  technicalExplain:   (id)              => api.post(`/ai-features/technical-explain/${id}`),
  schemaGenerator:    (id, schemaType)  => api.post(`/ai-features/schema-generator/${id}`, { schemaType }),
  priorityRecs:       (id)              => api.post(`/ai-features/priority-recs/${id}`),
  battleMode:         (id1, id2)        => api.post(`/ai-features/battle-mode`, { id1, id2 }),
  report:             (id)              => api.post(`/ai-features/report/${id}`),
}

export default api
