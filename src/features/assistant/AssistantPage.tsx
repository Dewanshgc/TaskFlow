import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Check, RotateCcw, Send, Sparkles } from 'lucide-react'
import { assistantService, confirmAssistantMessage, createAssistantConversation, listAssistantConversations, loadAssistantMessages, saveAssistantMessage, type AssistantConversation, type AssistantStoredMessage, type ConfirmationCard } from './services/assistantService'

type Message = AssistantStoredMessage
const welcome: Message = { id:'welcome', role:'assistant', text:'Your TaskFlow assistant is ready. Ask about planning tasks or scheduling events.', confirmed:false, createdAt:'' }

const suggestions = [
  'Add Java interview preparation tomorrow at 10 AM',
  'Plan my priorities for this week',
  'Schedule a product planning meeting',
]

export function AssistantPage() {
  const [messages, setMessages] = useState<Message[]>([welcome])
  const [conversations, setConversations] = useState<AssistantConversation[]>([])
  const [activeConversation, setActiveConversation] = useState<string | null>(null)
  const [historyLoading, setHistoryLoading] = useState(true)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const queryClient = useQueryClient()

  useEffect(() => {
    void listAssistantConversations().then((items) => {
      setConversations(items)
      if (items[0]) setActiveConversation(items[0].id)
      else setHistoryLoading(false)
    }).catch((caught) => {
      setError(caught instanceof Error ? caught.message : 'Could not load chat history')
      setHistoryLoading(false)
    })
  }, [])

  useEffect(() => {
    if (!activeConversation) return
    void loadAssistantMessages(activeConversation).then(setMessages).catch((caught) => {
      setError(caught instanceof Error ? caught.message : 'Could not load this conversation')
    }).finally(() => setHistoryLoading(false))
  }, [activeConversation])

  const send = async (text = input) => {
    const clean = text.trim()
    if (!clean || loading) return
    setInput('')
    setError('')
    setLoading(true)
    try {
      let conversationId = activeConversation
      if (!conversationId) {
        const conversation = await createAssistantConversation(clean)
        conversationId = conversation.id
        setConversations((current) => [conversation,...current])
      }
      const userMessage = await saveAssistantMessage(conversationId,'user',clean)
      setMessages((current) => current[0]?.id === 'welcome' ? [userMessage] : [...current,userMessage])
      const history = messages.filter((item) => item.id !== 'welcome').map((item) => ({ role:item.role,content:item.text }))
      const reply = await assistantService.send(clean,history)
      const assistantMessage = await saveAssistantMessage(conversationId,'assistant',reply.text,reply.confirmation)
      setMessages((current) => [...current,assistantMessage])
      if (!activeConversation) setActiveConversation(conversationId)
      const updated = await listAssistantConversations()
      setConversations(updated)
      requestAnimationFrame(() => listRef.current?.scrollTo({ top:listRef.current.scrollHeight, behavior:'smooth' }))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The assistant couldn’t respond.')
    } finally {
      setLoading(false)
    }
  }

  const reset = () => { setActiveConversation(null); setMessages([welcome]); setError('') }

  const confirmProposal = async (draft: ConfirmationCard, messageId: string) => {
    setCreating(true)
    setError('')
    try {
      if (draft.kind === 'task') await assistantService.createTask(draft)
      else await assistantService.createEvent(draft)
      setMessages((items) => items.map((item) => item.id === messageId ? { ...item,confirmed:true } : item))
      await confirmAssistantMessage(messageId)
      void queryClient.invalidateQueries({ queryKey:['tasks'] })
      void queryClient.invalidateQueries({ queryKey:['dashboard'] })
      void queryClient.invalidateQueries({ queryKey:['calendar'] })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The task could not be saved.')
    } finally {
      setCreating(false)
    }
  }

  return <div className="assistant-page"><header className="assistant-heading"><div><p className="eyebrow">TaskFlow AI</p><h1>AI Assistant</h1></div><button className="secondary-button" onClick={reset}><RotateCcw size={16} />New chat</button></header>
    <div className="assistant-layout"><aside className="assistant-history"><header><strong>Recent chats</strong></header>{historyLoading ? <p className="history-empty">Loading history…</p> : conversations.length ? conversations.map((conversation) => <button key={conversation.id} className={`history-item ${activeConversation === conversation.id ? 'active' : ''}`} onClick={() => { setHistoryLoading(true); setActiveConversation(conversation.id) }}><Sparkles size={15} /><div><strong>{conversation.title}</strong><small>{new Date(conversation.updatedAt).toLocaleString()}</small></div></button>) : <p className="history-empty">Your saved conversations will appear here.</p>}</aside>
      <section className="assistant-chat"><div className="chat-messages" ref={listRef}>{messages.map((message) => <div className={`chat-message ${message.role}`} key={message.id}>{message.role === 'assistant' ? <span className="assistant-avatar"><Sparkles size={16} /></span> : null}<div className="chat-bubble"><p>{message.text}</p>{message.confirmation ? <Confirmation confirmation={message.confirmation} busy={creating} confirmed={message.confirmed} onConfirm={() => message.confirmation && void confirmProposal(message.confirmation, message.id)} /> : null}</div></div>) }{loading ? <div className="chat-message assistant"><span className="assistant-avatar"><Sparkles size={16} /></span><div className="typing-bubble"><i /><i /><i /></div></div> : null}{error ? <div className="assistant-error">{error}</div> : null}</div>
        {messages.length === 1 && !activeConversation ? <div className="chat-suggestions">{suggestions.map((suggestion) => <button key={suggestion} onClick={() => send(suggestion)}>{suggestion}</button>)}</div> : null}
        <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); void send() }}><textarea value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask TaskFlow AI..." onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send() } }} /><button type="submit" disabled={!input.trim() || loading} aria-label="Send message"><Send size={18} /></button></form>
      </section>
    </div>
  </div>
}

function Confirmation({ confirmation, busy, confirmed, onConfirm }: { confirmation: ConfirmationCard; busy: boolean; confirmed: boolean; onConfirm: () => void }) {
  return <div className="confirmation-card"><header><span>{confirmation.kind === 'task' ? 'Task' : 'Event'}</span>{confirmed ? <strong className="confirmed"><Check size={14} />Added</strong> : null}</header><h3>{confirmation.title}</h3><div className="confirmation-details">{confirmation.kind === 'task' ? <><span>{confirmation.dueDate}</span><span>{confirmation.priority} priority</span><span>{confirmation.workspace}</span></> : <><span>{confirmation.date}</span><span>{confirmation.time}</span><span>{confirmation.workspace}</span></>}</div>{!confirmed ? <button disabled={busy} onClick={onConfirm}>{busy ? 'Creating…' : confirmation.kind === 'task' ? 'Create task' : 'Create event'}</button> : null}</div>
}
