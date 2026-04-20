'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { z } from 'zod'
import { authApi } from '@/lib/api'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Download, Loader2 } from 'lucide-react'

// Validated shape of the error body returned by /auth/export-my-data when rate-limited.
// JSON.parse + unchecked cast would happily hand a user-controlled blob downstream
// — Zod narrows the types and drops anything that doesn't match the schema.
const ExportErrorSchema = z.object({
  error: z.string().optional(),
  details: z
    .object({
      nextAvailableAt: z.string().optional(),
    })
    .optional(),
})

async function parseBlobError(err: unknown): Promise<string | null> {
  try {
    const data = (err as { response?: { data?: Blob } })?.response?.data
    if (!data || typeof data.text !== 'function') return null
    const text = await data.text()
    const parsed = ExportErrorSchema.safeParse(JSON.parse(text))
    if (!parsed.success) return null
    if (parsed.data.details?.nextAvailableAt) {
      const next = new Date(parsed.data.details.nextAvailableAt).toLocaleString('ru-RU')
      return `Экспорт будет доступен после ${next}`
    }
    return parsed.data.error || null
  } catch {
    return null
  }
}

export function DataExportButton() {
  const [open, setOpen] = useState(false)

  const mutation = useMutation({
    mutationFn: () => authApi.exportMyData(),
    onSuccess: (res) => {
      const blob = new Blob([res.data], { type: 'application/zip' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const date = new Date().toISOString().slice(0, 10)
      a.download = `qleex-data-export-${date}.zip`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      setOpen(false)
      toast.success('Данные экспортированы')
    },
    onError: (err: unknown) => {
      setOpen(false)
      const fallback = 'Не удалось экспортировать данные'
      parseBlobError(err).then((msg) => toast.error(msg || fallback)).catch(() => toast.error(fallback))
    },
  })

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          className="w-full rounded-2xl h-12"
          data-testid="data-export-trigger"
        >
          <Download size={16} className="mr-2" />
          Скачать мои данные
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Экспорт данных</AlertDialogTitle>
          <AlertDialogDescription>
            Экспорт содержит все ваши персональные данные, включая телефон и email.
            Храните файл в безопасном месте.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Отмена</AlertDialogCancel>
          <Button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
            data-testid="data-export-confirm"
          >
            {mutation.isPending ? (
              <>
                <Loader2 size={16} className="mr-2 animate-spin" />
                Экспортируем...
              </>
            ) : (
              'Скачать'
            )}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
