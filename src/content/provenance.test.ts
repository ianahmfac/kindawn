import { isHealthContentReviewed, validateContentManifest } from './provenance';

const validManifest = {
  id: 'cdc-milestones',
  publisher: 'Centers for Disease Control and Prevention',
  title: 'Learn the Signs. Act Early. milestone checklists',
  versionLabel: 'Reviewed 2026-12-15',
  sourceUrl: 'https://www.cdc.gov/act-early/milestones/index.html',
  retrievedAt: '2026-12-29',
  sourceFiles: [
    {
      path: 'cdc-milestones/milestones-2-months.html',
      sha256: 'a'.repeat(64),
      bytes: 20480,
    },
  ],
  transformation: { script: 'scripts/content/build-milestones.mjs', version: '1.0.0' },
  reviewer: null,
  licenseNote: 'CDC public-domain content; attribution retained in the Sumber & metode screen.',
};

describe('content provenance validation', () => {
  it('accepts a well-formed manifest without a reviewer, flagged as unreviewed', () => {
    const result = validateContentManifest(validManifest);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.id).toBe('cdc-milestones');
      expect(isHealthContentReviewed(result.value)).toBe(false);
    }
  });

  it('flags a manifest as reviewed only with a named reviewer and date', () => {
    const reviewed = {
      ...validManifest,
      reviewer: { name: 'dr. Review', role: 'Pediatrician', reviewedAt: '2026-12-30' },
    };
    const result = validateContentManifest(reviewed);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(isHealthContentReviewed(result.value)).toBe(true);
    }
  });

  it('rejects missing hashes, insecure URLs, bad dates, and empty source lists', () => {
    const result = validateContentManifest({
      ...validManifest,
      sourceUrl: 'javascript:alert(1)',
      retrievedAt: '2026-02-30',
      sourceFiles: [],
      transformation: { script: '', version: '1.0.0' },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const joined = result.error.join(' | ');
      expect(joined).toContain('sourceUrl');
      expect(joined).toContain('retrievedAt');
      expect(joined).toContain('sourceFiles');
      expect(joined).toContain('transformation.script');
    }
  });

  it('rejects unknown content families and malformed reviewers', () => {
    const result = validateContentManifest({
      ...validManifest,
      id: 'some-blog',
      reviewer: { name: '', role: 'Pediatrician', reviewedAt: '30-12-2026' },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toEqual(
        expect.arrayContaining([
          expect.stringContaining('id'),
          expect.stringContaining('reviewer.name'),
          expect.stringContaining('reviewer.reviewedAt'),
        ]),
      );
    }
  });
});
