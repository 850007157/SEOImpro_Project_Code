import { createContext, useContext, useState, useEffect } from 'react'
import { authAPI } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('seo_token')
    const savedUser = localStorage.getItem('seo_user')
    if (token && savedUser) {
      setUser(JSON.parse(savedUser))
      authAPI.me().then(res => {
        setUser(res.data.user)
        localStorage.setItem('seo_user', JSON.stringify(res.data.user))
      }).catch((err) => {
        if (err.response?.status === 401) logout()
      })
    }
    setLoading(false)
  }, [])

  const login = async (email, password) => {
    const res = await authAPI.login({ email, password })
    localStorage.setItem('seo_token', res.data.token)
    localStorage.setItem('seo_user', JSON.stringify(res.data.user))
    setUser(res.data.user)
    return res.data
  }

  const register = async (name, email, password) => {
    const res = await authAPI.register({ name, email, password })
    localStorage.setItem('seo_token', res.data.token)
    localStorage.setItem('seo_user', JSON.stringify(res.data.user))
    setUser(res.data.user)
    return res.data
  }

  const logout = () => {
    localStorage.removeItem('seo_token')
    localStorage.removeItem('seo_user')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
