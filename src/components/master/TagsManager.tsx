'use client'

import { useState } from 'react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useTags, useCreateTag, useUpdateTag, useDeleteTag } from '@/hooks/useClientCrm'
import { Pencil, Trash2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

const PRESET_COLORS = ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899', '#6B7280', '#0EA5E9']
const MAX_TAGS = 50

interface TagsManagerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function TagsManager({ open, onOpenChange }: TagsManagerProps) {
  const { data: tags = [] } = useTags()
  const createTag = useCreateTag()
  const updateTag = useUpdateTag()
  const deleteTag = useDeleteTag()

  const [showAdd, setShowAdd] = useState(false)
  const [newName, setNewName] = useState('')
  // Wave 11a — PRESET_COLORS is a non-empty constant tuple; [0] is defined.
  const [newColor, setNewColor] = useState<string>(PRESET_COLORS[0]!)
  const [editId, setEditId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editColor, setEditColor] = useState<string>('')
  const [deleteId, setDeleteId] = useState<string | null>(null)

  function handleCreate() {
    const trimmed = newName.trim()
    if (!trimmed) return
    if (tags.some((t) => t.name.toLowerCase() === trimmed.toLowerCase())) {
      toast.error('Тег с таким именем уже существует')
      return
    }
    createTag.mutate({ name: trimmed, color: newColor }, {
      onSuccess: () => { setNewName(''); setShowAdd(false) },
    })
  }

  function handleUpdate() {
    if (!editId) return
    const trimmed = editName.trim()
    if (!trimmed) return
    if (tags.some((t) => t.id !== editId && t.name.toLowerCase() === trimmed.toLowerCase())) {
      toast.error('Тег с таким именем уже существует')
      return
    }
    updateTag.mutate({ tagId: editId, data: { name: trimmed, color: editColor || undefined } }, {
      onSuccess: () => setEditId(null),
      onError: () => toast.error('Не удалось сохранить тег'),
    })
  }

  function handleDelete() {
    if (!deleteId) return
    deleteTag.mutate(deleteId, {
      onSuccess: () => setDeleteId(null),
      onError: () => toast.error('Не удалось удалить тег'),
    })
  }

  return (
    <>
      <ResponsiveSheet open={open} onOpenChange={onOpenChange} title="Управление тегами" context="tags-manager">
        <div className="space-y-3 py-2">
          {tags.map((tag) => (
            <div key={tag.id} className="flex items-center gap-2">
              {editId === tag.id ? (
                <>
                  <div className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: editColor || '#6B7280' }} />
                  <Input
                    data-testid="edit-tag-name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="h-8 text-sm flex-1"
                    maxLength={30}
                    autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                    onKeyDown={(e) => e.key === 'Enter' && handleUpdate()}
                  />
                  <div className="flex gap-1">
                    {PRESET_COLORS.map((c) => (
                      <button
                        key={c}
                        aria-label={`Цвет ${c}`}
                        className="w-4 h-4 rounded-full border-2"
                        style={{ backgroundColor: c, borderColor: editColor === c ? '#000' : 'transparent' }}
                        onClick={() => setEditColor(c)}
                      />
                    ))}
                  </div>
                  <Button size="sm" variant="ghost" className="h-8 px-2" onClick={handleUpdate}>
                    OK
                  </Button>
                  <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => setEditId(null)}>
                    ✕
                  </Button>
                </>
              ) : (
                <>
                  <div className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: tag.color || '#6B7280' }} />
                  <span data-testid="tag-name" className="text-sm flex-1 truncate">{tag.name}</span>
                  <Button
                    data-testid="edit-tag-btn"
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0"
                    onClick={() => { setEditId(tag.id); setEditName(tag.name); setEditColor(tag.color ?? '') }}
                  >
                    <Pencil size={14} />
                  </Button>
                  <Button
                    data-testid="delete-tag-btn"
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0 text-state-error"
                    onClick={() => setDeleteId(tag.id)}
                  >
                    <Trash2 size={14} />
                  </Button>
                </>
              )}
            </div>
          ))}

          {tags.length === 0 && (
            <p data-testid="empty-state" className="text-sm text-text-muted text-center py-4">Нет тегов</p>
          )}

          {showAdd ? (
            <div className="space-y-2 border-t pt-3">
              <Input
                data-testid="new-tag-name"
                placeholder="Имя тега"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={30}
                autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              />
              <div className="flex gap-1.5">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    data-testid="color-option"
                    aria-label={`Цвет ${c}`}
                    className="w-6 h-6 rounded-full border-2"
                    style={{ backgroundColor: c, borderColor: newColor === c ? '#000' : 'transparent' }}
                    onClick={() => setNewColor(c)}
                  />
                ))}
              </div>
              <div className="flex gap-2">
                <Button
                  data-testid="create-tag-btn"
                  className="flex-1"
                  size="sm"
                  disabled={!newName.trim() || createTag.isPending}
                  onClick={handleCreate}
                >
                  Создать
                </Button>
                <Button variant="outline" size="sm" onClick={() => setShowAdd(false)}>
                  Отмена
                </Button>
              </div>
            </div>
          ) : (
            tags.length < MAX_TAGS && (
              <Button
                data-testid="add-tag-btn"
                variant="outline"
                className="w-full"
                size="sm"
                onClick={() => setShowAdd(true)}
              >
                <Plus size={14} className="mr-1" /> Добавить тег
              </Button>
            )
          )}

          <p data-testid="tag-count" className="text-xs text-text-muted text-center">
            Тегов: {tags.length} / {MAX_TAGS}
          </p>
        </div>
      </ResponsiveSheet>

      <AlertDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить тег?</AlertDialogTitle>
            <AlertDialogDescription>
              Тег будет убран у всех клиентов. Это действие нельзя отменить.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction data-testid="confirm-delete" onClick={handleDelete}>
              Удалить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
