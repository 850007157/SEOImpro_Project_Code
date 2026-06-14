import { useState, useRef, useEffect } from 'react'
import { chatAPI } from '../services/api'
import api from '../services/api'
import './ChatBot.css'

const SUGGESTIONS = [
  'How do I improve my meta title?',
  'What is alt text and why does it matter?',
  'How can I fix slow page load times?',
  'What is schema markup?',
  'How do I optimise images for SEO?',
  'What are Core Web Vitals?',
]

function TypingDots() {
  return (
    <div className="chat-typing">
      <span /><span /><span />
    </div>
  )
}

function MessageBubble({ msg }) {
  const isUser = msg.role === 'user'
  return (
    <div className={`chat-msg ${isUser ? 'user' : 'bot'}`}>
      {!isUser && (
        <div className="chat-bot-avatar">
          <span>⚡</span>
        </div>
      )}
      <div className="chat-bubble">
        {msg.content.split('\n').map((line, i) => {
          if (line.startsWith('**') && line.endsWith('**')) {
            return <p key={i} style={{fontWeight:700,margin:'6px 0 2px'}}>{line.slice(2,-2)}</p>
          }
          if (line.startsWith('- ') || line.startsWith('• ')) {
            return <p key={i} style={{paddingLeft:12,margin:'2px 0'}}>• {line.slice(2)}</p>
          }
          if (line.match(/^\d+\.\s/)) {
            return <p key={i} style={{paddingLeft:12,margin:'2px 0'}}>{line}</p>
          }
          if (line.trim() === '') return <br key={i} />
          return <p key={i} style={{margin:'2px 0'}}>{line}</p>
        })}
      </div>
    </div>
  )
}

export default function ChatBot({ context = null }) {
  const [open, setOpen] = useState(false)
  const [apiStatus, setApiStatus] = useState(null) // null | 'ok' | 'no-key' | 'offline'
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: "Hi! I'm SEO Impro Assistant 👋\n\nI can help you with technical SEO, content optimisation, image best practices, and more. What would you like to know?",
    },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [unread, setUnread] = useState(0)
  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    if (open) {
      setUnread(0)
      setTimeout(() => inputRef.current?.focus(), 100)
      // Check backend + API key status
      api.get('/chat/status')
        .then(res => {
          setApiStatus(res.data.geminiKeyConfigured ? 'ok' : 'no-key')
        })
        .catch(() => setApiStatus('offline'))
    }
  }, [open])

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, open])

  const sendMessage = async (text) => {
    const msg = (text || input).trim()
    if (!msg || loading) return
    setInput('')

    const userMsg = { role: 'user', content: msg }
    const newMessages = [...messages, userMsg]
    setMessages(newMessages)
    setLoading(true)

    try {
      const history = newMessages.slice(0, -1).slice(-10)
      const res = await chatAPI.send(msg, history, context)
      const botMsg = { role: 'assistant', content: res.data.reply }
      setMessages(prev => [...prev, botMsg])
      if (!open) setUnread(u => u + 1)
    } catch (err) {
      console.error('[ChatBot] error:', err)
      let errContent = "Something went wrong. Please try again."

      if (!err.response) {
        // Network error — backend unreachable
        errContent = "⚠️ Cannot reach the backend server.\n\nPlease make sure the backend is running:\n• Open a terminal in the backend folder\n• Run: npm run dev\n• It should start on http://localhost:5000"
      } else if (err.response?.status === 429) {
        errContent = "⏳ You've sent too many messages. Please wait a moment and try again."
      } else if (err.response?.status === 500) {
        const detail = err.response.data?.error || ''
        errContent = `❌ Server error: ${detail || 'Check backend terminal for logs.'}\n\nIf this says API key or Gemini — verify your GEMINI_API_KEY in backend/.env is correct and has no surrounding quotes.`
      } else if (err.response?.status === 401) {
        errContent = "🔒 Session expired. Please log in again."
      } else {
        errContent = `❌ Error ${err.response?.status}: ${err.response?.data?.error || 'Unexpected error.'}`
      }

      setMessages(prev => [...prev, { role: 'assistant', content: errContent }])
    } finally {
      setLoading(false)
    }
  }

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const clearChat = () => {
    setMessages([{
      role: 'assistant',
      content: "Chat cleared! How can I help you with SEO today?",
    }])
  }

  return (
    <>
      {/* Floating Button */}
      <button
        className={`chat-fab ${open ? 'open' : ''}`}
        onClick={() => setOpen(o => !o)}
        aria-label="Open SEO Assistant"
      >
        {open ? (
          <span className="chat-fab-icon">✕</span>
        ) : (
          <>
            <span className="chat-fab-icon">💬</span>
            {unread > 0 && <span className="chat-fab-badge">{unread}</span>}
          </>
        )}
        <span className="chat-fab-pulse" />
      </button>

      {/* Chat Window */}
      {open && (
        <div className="chat-window">
          {/* Header */}
          <div className="chat-header">
            <div className="chat-header-left">
              <div className="chat-header-avatar">
                <span>⚡</span>
                <span className="chat-online-dot" />
              </div>
              <div>
                <div className="chat-header-name">SEO Impro Assistant</div>
                <div className="chat-header-status">Powered by Gemini AI · Always online</div>
              </div>
            </div>
            <div className="chat-header-actions">
              {context && (
                <div className="chat-context-pill" title={`Analysing ${context.url}`}>
                  🔍 {context.url ? new URL(context.url).hostname : 'Context active'}
                </div>
              )}
              <button className="chat-header-btn" onClick={clearChat} title="Clear chat">🗑️</button>
              <button className="chat-header-btn" onClick={() => setOpen(false)} title="Close">✕</button>
            </div>
          </div>

          {/* Status banner */}
          {apiStatus === 'offline' && (
            <div style={{background:'#fef2f2',borderBottom:'1px solid #fecaca',padding:'8px 14px',fontSize:12,color:'#b91c1c',lineHeight:1.5}}>
              ⚠️ <strong>Backend offline.</strong> Run <code style={{background:'#fee2e2',padding:'1px 4px',borderRadius:3}}>npm run dev</code> in the <code style={{background:'#fee2e2',padding:'1px 4px',borderRadius:3}}>backend</code> folder, then reopen the chat.
            </div>
          )}
          {apiStatus === 'no-key' && (
            <div style={{background:'#fffbeb',borderBottom:'1px solid #fde68a',padding:'8px 14px',fontSize:12,color:'#92400e',lineHeight:1.5}}>
              🔑 <strong>GEMINI_API_KEY missing.</strong> Add it to <code style={{background:'#fef3c7',padding:'1px 4px',borderRadius:3}}>backend/.env</code> and restart the server.{' '}
              <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" style={{color:'#d97706',fontWeight:600}}>Get a free key →</a>
            </div>
          )}

          {/* Messages */}
          <div className="chat-messages">
            {messages.map((msg, i) => (
              <MessageBubble key={i} msg={msg} />
            ))}
            {loading && (
              <div className="chat-msg bot">
                <div className="chat-bot-avatar"><span>⚡</span></div>
                <div className="chat-bubble"><TypingDots /></div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Suggestions (only show before first user message) */}
          {messages.length === 1 && (
            <div className="chat-suggestions">
              {SUGGESTIONS.map((s, i) => (
                <button key={i} className="chat-suggestion" onClick={() => sendMessage(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <div className="chat-input-area">
            <textarea
              ref={inputRef}
              className="chat-input"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Ask anything about SEO…"
              rows={1}
              disabled={loading}
            />
            <button
              className="chat-send-btn"
              onClick={() => sendMessage()}
              disabled={!input.trim() || loading}
            >
              {loading ? '…' : '↑'}
            </button>
          </div>
          <div className="chat-footer-note">Press Enter to send · Shift+Enter for new line</div>
        </div>
      )}
    </>
  )
}
