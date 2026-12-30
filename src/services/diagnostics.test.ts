import {
  createDiagnostics,
  diagnostics,
  normalizeEventName,
  scrubDiagnosticFields,
  type DiagnosticEntry,
} from './diagnostics';

describe('privacy-safe diagnostics', () => {
  it('keeps only allowlisted technical fields and drops child and family data', () => {
    const clean = scrubDiagnosticFields({
      screen: 'today',
      status: 'saved',
      errorCode: 'invite_rate_limited',
      childName: 'Budi',
      childId: '123e4567-e89b-72d3-a456-426614174000',
      birthDate: '2026-05-20',
      weightG: 6400,
      note: 'Ibu susah tidur',
      photoUri: 'file:///private/photo.jpg',
      inviteCode: 'ABCD-EFGH-JKLM',
      token: 'secret-token',
      spaceId: 'space-1',
    });

    expect(clean).toEqual({
      screen: 'today',
      status: 'saved',
      errorCode: 'invite_rate_limited',
    });
  });

  it('redacts free text and identifier-like values even under allowlisted keys', () => {
    const clean = scrubDiagnosticFields({
      screen: 'Budi Santoso',
      route: '123e4567-e89b-72d3-a456-426614174000',
      errorCode: 'parent@example.com',
      source: '+62 812-3456-7890',
      step: 'ABCD-EFGH-JKLM',
      status: 'x'.repeat(80),
      count: 3,
    });

    expect(clean).toEqual({
      screen: '[redacted]',
      route: '[redacted]',
      errorCode: '[redacted]',
      source: '[redacted]',
      step: '[redacted]',
      status: '[redacted]',
      count: 3,
    });
  });

  it('normalizes invalid event names to a safe placeholder', () => {
    expect(normalizeEventName('care.log_saved')).toBe('care.log_saved');
    expect(normalizeEventName('Child Budi weight 6.4kg')).toBe('invalid_event');
    expect(normalizeEventName('')).toBe('invalid_event');
  });

  it('emits scrubbed entries to an injected sink with a deterministic clock', () => {
    const entries: DiagnosticEntry[] = [];
    const logger = createDiagnostics({
      sink: (entry) => entries.push(entry),
      now: () => new Date('2026-12-30T01:02:03.000Z'),
    });

    logger.warn('sync.upload_failed', {
      screen: 'today',
      errorCode: 'row_not_found_or_forbidden',
      childName: 'Budi',
    });
    logger.error('log_saved', { childName: 'Budi', weightG: 6400 });

    expect(entries).toEqual([
      {
        level: 'warn',
        event: 'sync.upload_failed',
        timestamp: '2026-12-30T01:02:03.000Z',
        fields: { screen: 'today', errorCode: 'row_not_found_or_forbidden' },
      },
      {
        level: 'error',
        event: 'log_saved',
        timestamp: '2026-12-30T01:02:03.000Z',
        fields: {},
      },
    ]);
  });

  it('never throws when a sink fails, and the default logger is a no-op', () => {
    const failing = createDiagnostics({
      sink: () => {
        throw new Error('sink offline');
      },
    });
    expect(() => failing.info('app.started', { platform: 'ios' })).not.toThrow();
    expect(() => diagnostics.info('app.started')).not.toThrow();
  });
});
