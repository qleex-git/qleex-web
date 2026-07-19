'use client'

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { isClientImportEnabled } from '@/lib/features'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { ArrowLeft } from 'lucide-react'

/**
 * Where masters actually get stuck is not our wizard — it is getting the file OUT of their current
 * system. The research behind this feature found that no Russian beauty CRM documents its export
 * format, and two of the market leaders hide the export in a non-obvious place: YCLIENTS mails the file
 * as a link instead of downloading it, and DIKIDI has no self-serve export at all.
 *
 * So this page documents the step BEFORE ours, per vendor, with the traps named.
 */
type Source = {
  id: string
  name: string
  steps: string[]
  warning?: string
}

const SOURCES: Source[] = [
  {
    id: 'yclients',
    name: 'YCLIENTS',
    steps: [
      'Клиенты → Клиентская база.',
      'Справа сверху «Операции с Excel» → «Выгрузить в Excel».',
      'Файл придёт ССЫЛКОЙ НА ПОЧТУ — он не скачивается в браузере. Проверьте почту, скачайте .xlsx и загрузите его сюда.',
    ],
    warning:
      'Нужны права: показывать телефоны и email, выгружать список в Excel, показывать клиентов всех сотрудников. Без них выгрузка будет неполной.',
  },
  {
    id: 'altegio',
    name: 'Altegio',
    steps: [
      'Clients → Client Database.',
      '«Excel» → «Export to Excel».',
      'Заголовки будут на латинице — это нормально, мы их распознаём, а что не распознаем, вы сопоставите вручную.',
    ],
  },
  {
    id: 'arnica',
    name: 'Арника',
    steps: [
      'Настройки → Загрузка из таблиц — там же можно скачать образец, чтобы понять формат.',
      'Выгрузите справочник клиентов в Excel.',
      'В файле два листа: «Клиенты» и «Категории». Загружайте как есть — на шаге сопоставления выберите нужный лист.',
    ],
    warning:
      'В одном файле два разных формата дат: день рождения как ДД.ММ.ГГГГ, а дата последнего визита как ГГГГ.ММ.ДД. Мы понимаем оба.',
  },
  {
    id: 'dikidi',
    name: 'DIKIDI',
    steps: [
      'Самостоятельной выгрузки клиентской базы в DIKIDI нет.',
      'Напишите в их поддержку и попросите выгрузку клиентской базы в Excel.',
      'Полученный файл загрузите сюда — колонки сопоставите вручную.',
    ],
  },
  {
    id: '1c',
    name: '1С:Салон красоты',
    steps: [
      'Откройте справочник «Контрагенты» (клиенты хранятся там).',
      '«Ещё» → «Вывести список…», отметьте нужные колонки (обязательно телефон — по умолчанию его может не быть).',
      'Файл → Сохранить как… → Лист Excel 2007 (.xlsx).',
    ],
    warning:
      'Над таблицей 1С обычно печатает заголовок отчёта, поэтому шапка окажется не в первой строке. Мы это определяем сами, а если ошибёмся — строку заголовка можно выбрать вручную.',
  },
  {
    id: 'phone',
    name: 'Контакты телефона',
    steps: [
      'iPhone: Контакты → выделить → «Поделиться» → сохранить файл .vcf.',
      'Android: Контакты → Настройки → Экспорт → .vcf, либо выгрузите Google-контакты в CSV.',
      'Загрузите .vcf или CSV — сопоставлять ничего не придётся, мы поймём имена, телефоны и почту.',
    ],
  },
]

export default function ImportHelpPage() {
  if (!isClientImportEnabled()) notFound()

  return (
    <div className="space-y-6">
      <PageHeader
        title="Как выгрузить базу из другой программы"
        description="Пошагово для каждой системы — с ловушками, о которых обычно не пишут"
      />

      <div className="space-y-4">
        {SOURCES.map(source => (
          <section key={source.id} className="rounded-2xl border border-border-rest p-4" data-testid={`help-${source.id}`}>
            <h2 className="text-sm font-semibold">{source.name}</h2>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-text-secondary">
              {source.steps.map(step => <li key={step}>{step}</li>)}
            </ol>
            {source.warning ? (
              <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">{source.warning}</p>
            ) : null}
          </section>
        ))}
      </div>

      <section className="rounded-2xl border border-border-rest p-4">
        <h2 className="text-sm font-semibold">Совсем нет выгрузки?</h2>
        <p className="mt-2 text-sm text-text-secondary">
          Скачайте наш шаблон на странице импорта, заполните его в Excel и загрузите обратно.
          Колонки можно менять местами и переименовывать — вы сопоставите их вручную.
        </p>
      </section>

      <Button asChild variant="outline">
        <Link href="/master/clients/import"><ArrowLeft size={16} /> К импорту</Link>
      </Button>
    </div>
  )
}
