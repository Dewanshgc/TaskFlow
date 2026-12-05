import { useRef, useState } from 'react'
import { CalendarDays, Check, RotateCcw, Send, Sparkles } from 'lucide-react'
import { assistantService, type ConfirmationCard } from './services/assistantService'

type Message = { id: string; role: 'user' | 'assistant'; text: string; confirmation?: ConfirmationCard }

const suggestions = [
  'Add Java interview preparation tomorrow at 10 AM',
  'Plan my priorities for this week',
  'Schedule a product planning meeting',
]

export function AssistantPage() {
  const [messages, setMessages] = useState<Message[]>([
    { id:'welcome', role:'assistant', text:'Your TaskFlow assistant is ready. Ask about planning tasks or scheduling events.' },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const listRef = useRef<HTMLDivElement>(null)

  const send = async (text = input) => {
    const clean = text.trim()
    if (!clean || loading) return
    setInput('')
    setError('')
    setMessages((current) => [...current, { id:crypto.randomUUID(), role:'user', text:clean }])
    setLoading(true)
    try {
      const reply = await assistantService.send(clean)
      setMessages((current) => [...current, { id:crypto.randomUUID(), role:'assistant', text:reply.text, confirmation:reply.confirmation }])
      requestAnimationFrame(() => listRef.current?.scrollTo({ top:listRef.current.scrollHeight, behavior:'smooth' }))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The assistant couldn’t respond.')
    } finally {
      setLoading(false)
    }
  }

  const reset = () => { setMessages([{ id:'welcome', role:'assistant', text:'Conversation cleared. How can I help?' }]); setError('') }

  return <div className="assistant-page"><header className="assistant-heading"><div><p className="eyebrow">TaskFlow AI</p><h1>AI Assistant</h1></div><button className="secondary-button" onClick={reset}><RotateCcw size={16} />New chat</button></header>
    <div className="assistant-layout"><aside className="assistant-history"><header><strong>Recent chats</strong></header><button className="history-item active"><Sparkles size={15} /><div><strong>Today’s planning</strong><small>Just now</small></div></button><button className="history-item"><CalendarDays size={15} /><div><strong>Java interview prep</strong><small>Yesterday</small></div></button></aside>
      <section className="assistant-chat"><div className="chat-messages" ref={listRef}>{messages.map((message) => <div className={`chat-message ${message.role}`} key={message.id}>{message.role === 'assistant' ? <span className="assistant-avatar"><Sparkles size={16} /></span> : null}<div className="chat-bubble"><p>{message.text}</p>{message.confirmation ? <Confirmation confirmation={message.confirmation} /> : null}</div></div>) }{loading ? <div className="chat-message assistant"><span className="assistant-avatar"><Sparkles size={16} /></span><div className="typing-bubble"><i /><i /><i /></div></div> : null}{error ? <div className="assistant-error">{error}</div> : null}</div>
        {messages.length === 1 ? <div className="chat-suggestions">{suggestions.map((suggestion) => <button key={suggestion} onClick={() => send(suggestion)}>{suggestion}</button>)}</div> : null}
        <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); void send() }}><textarea value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask TaskFlow AI..." onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send() } }} /><button type="submit" disabled={!input.trim() || loading} aria-label="Send message"><Send size={18} /></button></form>
      </section>
    </div>
  </div>
}

function Confirmation({ confirmation }: { confirmation: ConfirmationCard }) {
  const [confirmed, setConfirmed] = useState(false)
  return <div className="confirmation-card"><header><span>{confirmation.kind === 'task' ? 'Task' : 'Event'}</span>{confirmed ? <strong className="confirmed"><Check size={14} />Added</strong> : null}</header><h3>{confirmation.title}</h3><div className="confirmation-details">{confirmation.kind === 'task' ? <><span>{confirmation.dueDate}</span><span>{confirmation.priority} priority</span><span>{confirmation.workspace}</span></> : <><span>{confirmation.date}</span><span>{confirmation.time}</span><span>{confirmation.workspace}</span></>}</div>{!confirmed ? <button onClick={() => setConfirmed(true)}>{confirmation.kind === 'task' ? 'Create task' : 'Create event'}</button> : null}</div>
}
