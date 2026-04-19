'use client'

import { useState, useEffect } from 'react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { Button } from '@/components/ui/button'
import { Section, Field, FormInput, FormTextarea } from '@/components/master/MasterForm'
import { AvatarUpload } from '@/components/ui/AvatarUpload'
import type { SalonMasterData } from '@/lib/api'

interface SalonMasterSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  master: SalonMasterData | null
  onSave: (data: { displayName: string; avatarUrl?: string; bio?: string }) => void
  isPending: boolean
}

export function SalonMasterSheet({ open, onOpenChange, master, onSave, isPending }: SalonMasterSheetProps) {
  const [displayName, setDisplayName] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [bio, setBio] = useState('')

  useEffect(() => {
    if (open) {
      // Sheet-open hydration: reset form fields from the current master snapshot.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sheet-open sync from server
      setDisplayName(master?.displayName ?? '')
       
      setAvatarUrl(master?.avatarUrl ?? '')
       
      setBio(master?.bio ?? '')
    }
  }, [open, master])

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={master ? 'Редактировать мастера' : 'Новый мастер'}
      context="salon-master-edit"
    >
      <div className="space-y-4 px-1">
        <Section title="Основное">
          <Field label="Имя" required>
            <FormInput value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Анна Иванова" />
          </Field>
          <AvatarUpload
            currentUrl={avatarUrl || undefined}
            onUploaded={(url) => setAvatarUrl(url)}
            size="sm"
          />
          <Field label="О мастере" hint="Кратко опишите специализацию">
            <FormTextarea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Колорист, стаж 5 лет" rows={3} maxLength={500} />
          </Field>
        </Section>
        <Button
          className="w-full rounded-xl h-11 font-semibold"
          onClick={() => onSave({ displayName, avatarUrl: avatarUrl || undefined, bio: bio || undefined })}
          disabled={!displayName.trim() || isPending}
        >
          {isPending ? 'Сохраняем...' : master ? 'Сохранить' : 'Добавить'}
        </Button>
      </div>
    </ResponsiveSheet>
  )
}
