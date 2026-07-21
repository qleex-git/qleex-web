'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { useTeamMessages, useSendTeamMessage } from '@/hooks/useTeamChat'
import { PageContainer } from '@/components/layout/PageContainer'
import { PageHeader } from '@/components/layout/PageHeader'
import { Send, Clock, AlertTriangle, UserCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { TeamChatMessage } from '@/types/api'

const QUICK_ACTIONS = [
  { key: 'RUNNING_LATE', label: 'Опаздываю', icon: Clock },
  { key: 'NEED_ASSIST', label: 'Нужна помощь', icon: AlertTriangle },
  { key: 'CLIENT_ARRIVED', label: 'Клиент пришёл', icon: UserCheck },
]

export default function TeamChatPage() {
  const router = useRouter()
  const { data: myProfile, isLoading: profileLoading } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then(r => r.data.data),
    staleTime: 30_000,
    retry: false,
  })
  const isSalonOwner = myProfile?.profileType === 'SALON_OWNER'

  useEffect(() => {
    if (!profileLoading && myProfile && !isSalonOwner) {
      router.replace('/master/dashboard')
    }
  }, [profileLoading, myProfile, isSalonOwner, router])

  const { data: messages, isLoading } = useTeamMessages(isSalonOwner)
  const sendMutation = useSendTeamMessage()
  const [input, setInput] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  if (profileLoading || (!myProfile && !profileLoading)) return null
  if (!isSalonOwner) return null

  const handleSend = () => {
    if (!input.trim()) return
    sendMutation.mutate({ message: input.trim() })
    setInput('')
  }

  const handleQuickAction = (key: string, label: string) => {
    sendMutation.mutate({ message: label, quickAction: key })
  }

  return (
    <PageContainer>
      <PageHeader title="Чат команды" />
      <div className="flex flex-col h-[calc(100svh-8rem)]">
        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-2 py-3 space-y-2">
          {isLoading && (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-10 rounded-xl motion-shimmer" />)}
            </div>
          )}

          {!isLoading && (!messages || messages.length === 0) && (
            <p className="text-center text-sm text-foreground/40 py-8">Нет сообщений</p>
          )}

          {messages?.map((msg: TeamChatMessage) => (
            <div key={msg.id} className={cn('flex', msg.isMine ? 'justify-end' : 'justify-start')}>
              <div className={cn(
                'max-w-[80%] rounded-2xl px-3 py-2 space-y-0.5',
                msg.isMine ? 'bg-primary text-white' : 'bg-surface-tinted text-foreground',
                msg.isQuickAction && !msg.isMine && 'border border-state-warning/30 bg-state-warning/10',
              )}>
                {!msg.isMine && (
                  <p className={cn('text-2xs font-medium', msg.isMine ? 'text-white/70' : 'text-foreground/50')}>
                    {msg.senderName} · {msg.senderRole === 'OWNER' ? 'Владелец' : 'Мастер'}
                  </p>
                )}
                <p className="text-sm">{msg.message}</p>
                {msg.bookingRefLabel && (
                  <span className={cn(
                    'inline-block rounded-full px-2 py-0.5 text-2xs font-medium mt-0.5',
                    msg.isMine ? 'bg-white/20 text-white' : 'bg-foreground/10 text-foreground/60',
                  )}>
                    {msg.bookingRefLabel}
                  </span>
                )}
                <p className={cn('text-xs', msg.isMine ? 'text-white/50' : 'text-foreground/30')}>
                  {new Date(msg.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Quick actions */}
        {/* Фаза 4 — три фиксированных quick-action контрола: перенос по строкам
            вместо невидимого скролла + 44px-floor для пальца (см. ui/button.tsx). */}
        <div className="flex flex-wrap gap-1.5 px-2 py-1.5 border-t border-border-rest">
          {QUICK_ACTIONS.map(qa => (
            <button
              key={qa.key}
              onClick={() => handleQuickAction(qa.key, qa.label)}
              disabled={sendMutation.isPending}
              className="flex items-center gap-1 rounded-full border border-border-rest bg-card px-2.5 py-2 text-xs font-medium text-foreground/60 hover:bg-surface-tinted transition-colors disabled:opacity-50 [@media(pointer:coarse)]:min-h-11"
            >
              <qa.icon size={10} />
              {qa.label}
            </button>
          ))}
        </div>

        {/* Input */}
        <div className="flex gap-2 px-2 py-2 border-t border-border-rest">
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() } }}
            aria-label="Сообщение"
            placeholder="Сообщение..."
            className="flex-1 rounded-xl border border-border-rest bg-card px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/20"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || sendMutation.isPending}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-white transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </PageContainer>
  )
}
