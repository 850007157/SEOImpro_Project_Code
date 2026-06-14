import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import ChatBot from './ChatBot'
import './Layout.css'

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const loc = useLocation()

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  const isActive = (path) => loc.pathname === path ? 'active' : ''
  // AnalysisPage renders its own context-aware ChatBot
  const showGlobalChat = !loc.pathname.startsWith('/analysis')

  return (
    <div className="layout">
      <nav className="navbar">
        <div className="container nav-inner">
          <Link to="/" className="nav-logo">
            <span className="logo-icon">⚡</span>
            SEO<span>Impro</span>
          </Link>

          <div className="nav-links">
            <Link to="/" className={`nav-link ${isActive('/')}`}>Home</Link>
            <Link to="/analysis" className={`nav-link ${isActive('/analysis')}`}>Analyser</Link>
            {user && <>
              <Link to="/compare" className={`nav-link ${isActive('/compare')}`}>Compare</Link>
              <Link to="/ai-features" className={`nav-link ${isActive('/ai-features')}`}>🤖 AI Features</Link>
              <Link to="/dashboard" className={`nav-link ${isActive('/dashboard')}`}>Dashboard</Link>
              {/* History link hidden — reserved for future use */}
            </>}
          </div>

          <div className="nav-actions">
            {user ? (
              <>
                <Link to="/profile" className="nav-user">
                  <span className="user-avatar">{user.name?.[0]?.toUpperCase()}</span>
                  <span className="user-name">{user.name}</span>
                  <span className={`plan-badge ${user.plan}`}>{user.plan}</span>
                </Link>
                <button className="btn btn-ghost btn-sm" onClick={handleLogout}>Sign Out</button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm">Sign In</Link>
                <Link to="/register" className="btn btn-primary btn-sm">Get Started</Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main className="main-content">
        <Outlet />
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <span>SEO Impro v2.0 · Professional SEO Analysis Platform</span>
          <span>© {new Date().getFullYear()} SEO Impro · All rights reserved</span>
        </div>
      </footer>

      {/* Global AI Chatbot — shown on all pages except analysis (which has context-aware version) */}
      {showGlobalChat && <ChatBot />}
    </div>
  )
}
