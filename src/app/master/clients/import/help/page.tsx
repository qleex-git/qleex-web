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
 * format, and two of the market leaders hide the export in a non-obvious place: YCLIENTS mails the
 * file as a link instead of downloading it, and DIKIDI does not document a self-serve export at all.
 *
 * So this page documents the step BEFORE ours, per vendor, with the traps named.
 *
 * EVERY claim here was verified against the vendor's own help centre (2026-07). Where a vendor does
 * not publish the path — Арника, Sonline, Beauty Pro — we say "ask their support" instead of
 * printing invented menu items: a confident wrong instruction costs the master more time than an
 * honest "we don't know". Do not add steps here without a source.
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
      'Файл НЕ скачается в браузере — придёт письмо со ссылкой на почту вашего личного кабинета.',
      'Если письмо потерялось, файл лежит в Обзор → Операции с данными — оттуда его можно скачать снова.',
    ],
    warning:
      'Нужны три права в блоке «Клиентская база»: показывать телефоны и email, выгружать список в Excel, показывать клиентов всех сотрудников. Без них телефоны придут скрытыми, а чужие клиенты вообще не попадут в файл.',
  },
  {
    id: 'altegio',
    name: 'Altegio',
    steps: [
      'Клиенты → Клиентская база → «Операции с Excel» → «Выгрузить в Excel».',
      'В английском интерфейсе: Clients → Client Database → Excel → Export to Excel.',
      'Как и в YCLIENTS, файл приходит ссылкой на почту, а не скачивается сразу.',
    ],
    warning:
      'В мобильном приложении есть «Сохранить в телефонную книгу» — это НЕ файл, а запись контактов в телефон. Для переноса нужна именно выгрузка в Excel с компьютера.',
  },
  {
    id: 'arnica',
    name: 'Арника',
    steps: [
      'Путь выгрузки Арника публично не описывает — запросите файл клиентов у их поддержки.',
      'Полученный файл (.xls) загружайте как есть — колонки сопоставите на нашем шаге.',
    ],
    warning:
      'В их файле обычно два листа: «Клиенты» и «Категории», причём клиент с несколькими категориями занимает несколько строк на втором листе. Даты бывают в разном виде: день рождения как ДД.ММ.ГГГГ или даже без года (ДД.ММ), дата визита как ГГГГ.ММ.ДД. Мы понимаем все три.',
  },
  {
    id: 'dikidi',
    name: 'DIKIDI',
    steps: [
      'Самостоятельной выгрузки клиентской базы у DIKIDI не документировано.',
      'Напишите в их поддержку (info@dikidi.net или чат в приложении) и попросите выгрузку клиентской базы.',
      'Полученный файл загрузите сюда.',
    ],
  },
  {
    id: '1c',
    name: '1С:Салон красоты',
    steps: [
      'Откройте справочник «Клиенты» — именно его, а не «Контрагенты».',
      'Переключите список в плоский режим (не «Дерево»), иначе в файл попадут строки-группы вперемешку с клиентами.',
      'Через «Настроить список…» добавьте нужные колонки — выгружается ТОЛЬКО то, что видно в списке.',
      '«Ещё» → «Вывести список…» (в старых версиях кнопка называется «Другие действия»), формат — «Табличный документ».',
      'Файл → Сохранить как… → «Лист Excel2007 (*.xlsx)».',
    ],
    warning:
      'Телефоны и email в 1С лежат в отдельной «Контактной информации» и в обычный список часто не попадают — проверьте, что колонка с телефоном в файле есть. Заголовок таблицы может оказаться не в первой строке: мы определим её сами, а если ошибёмся — строку заголовка можно выбрать вручную.',
  },
  {
    id: 'klientiks',
    name: 'Клиентикс',
    steps: [
      'Меню → Настройки → Импорт/экспорт данных, формат CSV (UTF-8).',
      'Выгружать может только сотрудник с ролью «Владелец».',
    ],
    warning:
      'Если клиентов больше 200, Клиентикс режет выгрузку на части, и каждую надо скачивать отдельно. Выгрузка всей базы одним файлом у них — платная услуга «Сопровождение». Части можно загружать к нам по очереди: повторная загрузка не создаёт дублей по телефону.',
  },
  {
    id: 'other',
    name: 'Sonline, Beauty Pro и другие',
    steps: [
      'Самостоятельная выгрузка клиентской базы у них публично не описана.',
      'Запросите файл у поддержки своего сервиса — просите Excel или CSV со списком клиентов.',
    ],
  },
  {
    id: 'google',
    name: 'Google Контакты',
    steps: [
      'Откройте contacts.google.com НА КОМПЬЮТЕРЕ — в мобильном приложении CSV не выгрузить.',
      'Отметьте любой контакт галочкой, затем слева вверху «Показать действия» → «Все».',
      'Справа вверху «Ещё» (три точки) → «Экспортировать» → формат «Google CSV».',
    ],
    warning:
      'Не открывайте и не пересохраняйте этот файл в Excel перед загрузкой: он в UTF-8 без BOM, и Excel на Windows превратит имена в кракозябры. Загружайте файл как есть — мы прочитаем его правильно.',
  },
  {
    id: 'iphone',
    name: 'iPhone',
    steps: [
      'С самого телефона всю базу выгрузить нельзя — нужен компьютер.',
      'Откройте icloud.com/contacts, значок действий над списком → «Выбрать все контакты».',
      'Значок «Поделиться» → «Экспорт vCard» — все контакты придут одним файлом .vcf.',
    ],
  },
  {
    id: 'android',
    name: 'Android',
    steps: [
      'Приложение «Контакты» → внизу «Управлять контактами» (в части версий — «Исправление и объединение»).',
      '«Экспорт в файл» → выберите аккаунт → «Экспортировать в VCF-файл».',
    ],
    warning:
      'На телефоне получится только .vcf — это нормально, мы его читаем. CSV бывает лишь в веб-версии Google Контактов на компьютере.',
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
              <p className="mt-2 rounded-xl bg-state-warning/10 px-3 py-2 text-xs text-state-warning">{source.warning}</p>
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
