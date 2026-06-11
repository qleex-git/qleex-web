import type { JsonLdObject } from '@/lib/seo/schema'

/**
 * Серверный эмиттер JSON-LD. ЦЕНТРАЛИЗУЕТ экранирование один раз на
 * сериализованной строке, чтобы ни один билдер не мог о нём забыть.
 *
 * Поля схем содержат пользовательский ввод (`bio` мастера, названия услуг),
 * поэтому экранируем символы, способные сломать `<script>` / JSON-в-HTML:
 * - `<` `>` `&` — закрытие тега / HTML-инъекция (`</script>`, `<!--`)
 * - U+2028 / U+2029 — валидны в JSON, но ломают парсинг внутри HTML/JS-контекста
 *
 * `application/ld+json` — это ДАННЫЕ, не исполняемый скрипт, поэтому CSP-nonce
 * для него не требуется.
 */
function serialize(data: JsonLdObject | JsonLdObject[]): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029")
}

export function JsonLd({
  data,
  id,
}: {
  data: JsonLdObject | JsonLdObject[]
  id?: string
}) {
  return (
    <script
      type="application/ld+json"
      id={id}
      dangerouslySetInnerHTML={{ __html: serialize(data) }}
    />
  )
}
