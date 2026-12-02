const REDACTED = '[REDACTADO]'
const ANSI_ESCAPE_PATTERN = new RegExp(`${String.fromCharCode(27)}\\[[0-?]*[ -/]*[@-~]`, 'g')

const SECRET_KEY_PATTERN =
  /(supabase_db_password|db_password|password|passfile|sslpassword|pgpass|supabase_access_token|access_token|refresh_token|api_token|apikey|api_key|client_secret|authorization|secret)(\s*["']?\s*[:=]\s*)(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\s,;]+)/gi

export function sanitizeDiagnosticText(value, maxLength = 4000, sensitiveValues = []) {
  if (value === null || value === undefined) {
    return ''
  }

  let text = String(value)
    .replace(ANSI_ESCAPE_PATTERN, '')
    .replace(/\r\n?/g, '\n')

  for (const sensitiveValue of sensitiveValues) {
    if (typeof sensitiveValue === 'string' && sensitiveValue.length > 0) {
      text = text.split(sensitiveValue).join(REDACTED)
    }
  }

  text = text.replace(/\b(?:postgres(?:ql)?|https?):\/\/[^\s"'`<>]+/gi, '[URL REDACTADA]')
  text = text.replace(SECRET_KEY_PATTERN, (_match, key, separator) => `${key}${separator}${REDACTED}`)
  text = text.replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, `Bearer ${REDACTED}`)
  text = text.replace(/\bsbp_[A-Za-z0-9]+\b/g, REDACTED)
  text = text.replace(/\bsb_secret_[A-Za-z0-9_-]+\b/g, REDACTED)
  text = text.replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, REDACTED)
  text = text.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[CORREO REDACTADO]')

  if (text.length > maxLength) {
    return `${text.slice(0, maxLength)}… [truncado]`
  }

  return text
}

export function parseJsonObject(text) {
  const normalized = String(text ?? '').replace(/^\uFEFF/, '').trim()
  if (!normalized) {
    return null
  }

  const candidates = [normalized]
  const firstBrace = normalized.indexOf('{')
  const lastBrace = normalized.lastIndexOf('}')
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(normalized.slice(firstBrace, lastBrace + 1))
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed
      }
    } catch {
      // Probar con el siguiente candidato.
    }
  }

  return null
}

export function getSupabaseError(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    return null
  }

  const error = parsed.error
  if (error && typeof error === 'object') {
    return {
      code: typeof error.code === 'string' && error.code ? error.code : 'Error',
      message: typeof error.message === 'string' ? error.message : '',
      suggestion: typeof error.suggestion === 'string' ? error.suggestion : '',
    }
  }

  if (parsed._tag === 'Error') {
    return {
      code: 'Error',
      message: typeof parsed.message === 'string' ? parsed.message : '',
      suggestion: '',
    }
  }

  return null
}

export function formatTarget(parsed) {
  const target = parsed?.target
  if (!target || typeof target !== 'object') {
    return ''
  }

  const parts = []
  if (typeof target.kind === 'string' && target.kind) {
    parts.push(target.kind)
  }
  if (typeof target.host === 'string' && target.host) {
    parts.push(target.host)
  }
  if (typeof target.port === 'number' || (typeof target.port === 'string' && target.port)) {
    parts.push(String(target.port))
  }

  return parts.join(' ')
}
