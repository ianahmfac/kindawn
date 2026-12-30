export type DiagnosticLevel = 'debug' | 'info' | 'warn' | 'error';
export type DiagnosticPrimitive = string | number | boolean | null;
export type DiagnosticFields = Record<string, DiagnosticPrimitive | undefined>;

export type DiagnosticEntry = {
  level: DiagnosticLevel;
  event: string;
  timestamp: string;
  fields: Record<string, DiagnosticPrimitive>;
};

export type DiagnosticSink = (entry: DiagnosticEntry) => void;

/**
 * Only technical, low-cardinality keys are allowed. Child names, notes, weights,
 * measurements, photos, invite codes, tokens, user/space IDs, and free text are
 * deliberately absent and dropped before any sink sees them.
 */
const ALLOWED_FIELD_KEYS = new Set([
  'screen',
  'route',
  'status',
  'errorCode',
  'attempt',
  'count',
  'durationMs',
  'platform',
  'appVersion',
  'networkState',
  'placement',
  'result',
  'source',
  'version',
  'kind',
  'code',
  'step',
  'mode',
  'theme',
  'locale',
  'online',
]);

const EVENT_NAME_PATTERN = /^[a-z][a-z0-9_.-]{0,63}$/i;
const MAX_FIELD_STRING_LENGTH = 64;
const SENSITIVE_VALUE_PATTERNS = [
  /@/,
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i,
  /\+?\d[\d\s-]{7,}\d/,
  /\b[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}\b/,
  /\s/,
];

export function normalizeEventName(event: string): string {
  const trimmed = event.trim();
  return EVENT_NAME_PATTERN.test(trimmed) ? trimmed.toLowerCase() : 'invalid_event';
}

function sanitizePrimitive(value: DiagnosticPrimitive): DiagnosticPrimitive {
  if (typeof value !== 'string') {
    if (typeof value === 'number' && !Number.isFinite(value)) return null;
    return value;
  }
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.length > MAX_FIELD_STRING_LENGTH) return '[redacted]';
  if (SENSITIVE_VALUE_PATTERNS.some((pattern) => pattern.test(trimmed))) return '[redacted]';
  return trimmed;
}

export function scrubDiagnosticFields(
  fields: DiagnosticFields | undefined,
): Record<string, DiagnosticPrimitive> {
  const clean: Record<string, DiagnosticPrimitive> = {};
  if (!fields) return clean;
  for (const [key, value] of Object.entries(fields)) {
    if (!ALLOWED_FIELD_KEYS.has(key) || value === undefined) continue;
    clean[key] = sanitizePrimitive(value);
  }
  return clean;
}

export type DiagnosticsOptions = {
  sink?: DiagnosticSink;
  now?: () => Date;
};

export type Diagnostics = {
  debug(event: string, fields?: DiagnosticFields): DiagnosticEntry;
  info(event: string, fields?: DiagnosticFields): DiagnosticEntry;
  warn(event: string, fields?: DiagnosticFields): DiagnosticEntry;
  error(event: string, fields?: DiagnosticFields): DiagnosticEntry;
  event(event: string, fields?: DiagnosticFields, level?: DiagnosticLevel): DiagnosticEntry;
};

/**
 * Creates a privacy-safe diagnostics logger. The default sink is a no-op so
 * app code never prints child data to the console by accident. A future
 * opt-in crash reporter must still scrub with the same rules.
 */
export function createDiagnostics(options: DiagnosticsOptions = {}): Diagnostics {
  const sink = options.sink ?? (() => undefined);
  const now = options.now ?? (() => new Date());

  function emit(level: DiagnosticLevel, event: string, fields?: DiagnosticFields): DiagnosticEntry {
    const entry: DiagnosticEntry = {
      level,
      event: normalizeEventName(event),
      timestamp: now().toISOString(),
      fields: scrubDiagnosticFields(fields),
    };
    try {
      sink(entry);
    } catch {
      // Diagnostics must never break a save, timer, or navigation.
    }
    return entry;
  }

  return {
    debug: (event, fields) => emit('debug', event, fields),
    info: (event, fields) => emit('info', event, fields),
    warn: (event, fields) => emit('warn', event, fields),
    error: (event, fields) => emit('error', event, fields),
    event: (event, fields, level = 'info') => emit(level, event, fields),
  };
}

/** App-wide no-op logger. */
export const diagnostics = createDiagnostics();
