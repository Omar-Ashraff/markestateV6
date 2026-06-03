import { useState, useRef, useEffect } from 'react'
import { streamChat } from '../api'
import styles from './ChatPanel.module.css'

const STORAGE_KEY = 'markestate_api_key'

export default function ChatPanel({ context }) {
  const [apiKey, setApiKey]       = useState(() => localStorage.getItem(STORAGE_KEY) || '')
  const [keyInput, setKeyInput]   = useState('')
  const [showKeyForm, setShowKeyForm] = useState(false)
  const [messages, setMessages]   = useState([
    { role: 'assistant', content: 'Hi! I have full context on your pipeline results. Ask me anything — which persona to prioritize, how to improve ROI, what the data says about budget allocation, etc.' }
  ])
  const [input, setInput]         = useState('')
  const [loading, setLoading]     = useState(false)
  const [open, setOpen]           = useState(false)
  const bottomRef                 = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, open])

  const saveKey = () => {
    localStorage.setItem(STORAGE_KEY, keyInput.trim())
    setApiKey(keyInput.trim())
    setKeyInput('')
    setShowKeyForm(false)
  }

  const clearKey = () => {
    localStorage.removeItem(STORAGE_KEY)
    setApiKey('')
  }

  const send = () => {
    const text = input.trim()
    if (!text || loading) return

    const history = messages
      .filter(m => m.role !== 'assistant' || messages.indexOf(m) > 0)
      .map(m => ({ role: m.role, content: m.content }))

    setMessages(prev => [...prev, { role: 'user', content: text }, { role: 'assistant', content: '' }])
    setInput('')
    setLoading(true)

    streamChat(
      text, context, history, apiKey,
      (chunk) => setMessages(prev => {
        const next = [...prev]
        next[next.length - 1] = { role: 'assistant', content: next[next.length - 1].content + chunk }
        return next
      }),
      () => setLoading(false),
      (err) => {
        setMessages(prev => {
          const next = [...prev]
          next[next.length - 1] = { role: 'assistant', content: `Error: ${err.message}` }
          return next
        })
        setLoading(false)
      },
    )
  }

  return (
    <div className={styles.wrapper}>
      <button className={styles.toggle} onClick={() => setOpen(o => !o)}>
        <span className={styles.toggleIcon}>◈</span>
        <span>Ask AI about these results</span>
        <span className={styles.toggleChevron}>{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className={styles.panel}>
          {/* API key bar */}
          <div className={styles.keyBar}>
            {apiKey ? (
              <>
                <span className={styles.keyOk}>● Claude API key set</span>
                <button className={styles.keyLink} onClick={clearKey}>Remove</button>
                <button className={styles.keyLink} onClick={() => setShowKeyForm(v => !v)}>Change</button>
              </>
            ) : (
              <>
                <span className={styles.keyMissing}>⚠ No API key — responses will be limited</span>
                <button className={styles.keyLink} onClick={() => setShowKeyForm(v => !v)}>Add key</button>
              </>
            )}
          </div>

          {showKeyForm && (
            <div className={styles.keyForm}>
              <input
                className={styles.keyInput}
                type="password"
                placeholder="sk-ant-..."
                value={keyInput}
                onChange={e => setKeyInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && saveKey()}
              />
              <button className={styles.keySave} onClick={saveKey} disabled={!keyInput.trim()}>Save</button>
            </div>
          )}

          {/* Messages */}
          <div className={styles.messages}>
            {messages.map((m, i) => (
              <div key={i} className={`${styles.msg} ${m.role === 'user' ? styles.msgUser : styles.msgBot}`}>
                {m.role === 'assistant' && <span className={styles.msgIcon}>◈</span>}
                <div className={styles.msgBubble}>
                  {m.content.split('\n').map((line, j) => (
                    <span key={j}>{line}{j < m.content.split('\n').length - 1 && <br />}</span>
                  ))}
                </div>
              </div>
            ))}
            {loading && (
              <div className={`${styles.msg} ${styles.msgBot}`}>
                <span className={styles.msgIcon}>◈</span>
                <div className={styles.msgBubble}>
                  <span className={styles.typing}><span/><span/><span/></span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className={styles.inputRow}>
            <input
              className={styles.input}
              placeholder="Ask about personas, budget, ROI, strategies..."
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && send()}
              disabled={loading}
            />
            <button className={styles.sendBtn} onClick={send} disabled={!input.trim() || loading}>
              →
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
