// DSH host plugin: registers a search provider that talks to a RustXNG
// metasearch server the user already runs (for example in podman).
//
// It downloads nothing and spawns nothing: every search is one HTTP request to
// the configured baseUrl. The provider is pinned by the bundle patch's
// `web.searchProvider` override. `baseUrl` is a volatile Config field, so it can
// be changed from the Plugins page without reloading the plugin.

import z from '@deepseek-ai/schemastery'

const DEFAULTS = {
  baseUrl: 'http://127.0.0.1:29483',
  searchTimeoutMs: 30000,
  maxResults: 10,
  language: '',
  safesearch: 1,
}

export const inject = ['web']

/** Config schema; volatile fields are editable through the DSH form editor. */
export const Config = z.object({
  baseUrl: z.string().pattern(/^https?:\/\/\S+$/u).default(DEFAULTS.baseUrl).volatile(),
  searchTimeoutMs: z.number().step(1).min(1000).max(300000).default(DEFAULTS.searchTimeoutMs).volatile(),
  maxResults: z.number().step(1).min(1).max(100).default(DEFAULTS.maxResults).volatile(),
  language: z.string().default(DEFAULTS.language).volatile(),
  safesearch: z.number().step(1).min(0).max(2).default(DEFAULTS.safesearch).volatile(),
})

/** Read a field that may be a volatile config ref (or a plain value in tests). */
function fieldValue(field, fallback) {
  const value = field && typeof field.get === 'function' ? field.get() : field
  return value === undefined || value === null ? fallback : value
}

/**
 * Read the live configuration and validate the endpoint.
 * @returns the normalized runtime configuration.
 */
function readConfig(config) {
  const baseUrl = String(fieldValue(config.baseUrl, DEFAULTS.baseUrl)).replace(/\/+$/, '')
  let parsed
  try {
    parsed = new URL(baseUrl)
  } catch {
    throw new Error(`rustxng-local baseUrl is not a valid URL: ${baseUrl}`)
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`rustxng-local baseUrl must be http(s), not ${parsed.protocol}`)
  }
  return {
    baseUrl,
    searchTimeoutMs: Number(fieldValue(config.searchTimeoutMs, DEFAULTS.searchTimeoutMs)),
    maxResults: Number(fieldValue(config.maxResults, DEFAULTS.maxResults)),
    language: String(fieldValue(config.language, DEFAULTS.language)),
    safesearch: Number(fieldValue(config.safesearch, DEFAULTS.safesearch)),
  }
}

export function apply(ctx, config) {
  // Fail activation early when the composed endpoint is unusable.
  readConfig(config)

  const provider = {
    id: 'rustxng-local',
    title: 'RustXNG (local)',
    description: {
      en: 'Searches through the RustXNG metasearch server you configure in this plugin; only its base URL is contacted.',
      ja: 'このプラグインで設定した RustXNG メタサーチサーバーで検索します。接続先は設定したベース URL のみです。',
    },
    // No network call here: selection and readiness checks stay local and fast.
    available: () => true,
    async search(request, signal) {
      const cfg = readConfig(config)
      const url = new URL(`${cfg.baseUrl}/search`)
      url.searchParams.set('q', request.query)
      url.searchParams.set('format', 'json')
      url.searchParams.set('safesearch', String(cfg.safesearch))
      if (cfg.language) url.searchParams.set('language', cfg.language)
      const limit = request.maxResults && request.maxResults > 0 ? request.maxResults : cfg.maxResults
      url.searchParams.set('max_results', String(limit))

      const timeout = AbortSignal.timeout(cfg.searchTimeoutMs)
      const combined = signal ? AbortSignal.any([signal, timeout]) : timeout
      let response
      try {
        response = await fetch(url, {
          signal: combined,
          headers: { accept: 'application/json', 'user-agent': 'dsh-rustxng-local' },
        })
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error)
        throw new Error(`RustXNG request to ${url.origin} failed: ${reason}`)
      }
      if (!response.ok) {
        throw new Error(`RustXNG at ${url.origin} responded HTTP ${response.status}`)
      }
      const data = await response.json()
      const results = Array.isArray(data?.results) ? data.results : []
      const sources = results
        .filter((item) => item && typeof item.url === 'string' && item.url.length > 0)
        .map((item) => {
          const source = { url: item.url }
          if (typeof item.title === 'string' && item.title) source.title = item.title
          const snippet = typeof item.content === 'string' && item.content ? item.content : item.snippet
          if (typeof snippet === 'string' && snippet) source.snippet = snippet
          if (typeof item.publishedDate === 'string' && item.publishedDate) source.publishedAt = item.publishedDate
          return source
        })

      let content
      if (Array.isArray(data?.answers)) {
        const parts = data.answers
          .map((answer) => (answer && typeof answer.content === 'string' ? answer.content : ''))
          .filter(Boolean)
        if (parts.length) content = parts.join('\n')
      }
      return { sources, ...(content ? { content } : {}), truncated: false }
    },
  }

  ctx.effect(() => ctx.web.registerSearchProvider(provider), 'rustxng-local: search provider')
}
