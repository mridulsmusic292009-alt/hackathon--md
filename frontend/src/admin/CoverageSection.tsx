import { useMemo, useState } from 'react';
import { Globe, Search } from 'lucide-react';
import {
  AlertBanner,
  Card,
  EmptyState,
  Input,
  Select,
  StatusBadge,
} from '../components/ui';
import { INDIA_JURISDICTIONS } from '../data/jurisdictions';
import type {
  CollectionDocument,
  CollectionSource,
  CoverageMetadata,
} from './types';

interface Props {
  coverage: CoverageMetadata | null;
  sources: CollectionSource[];
  documents: CollectionDocument[];
}

interface CoverageRow {
  code: string;
  name: string;
  level: 'central' | 'state' | 'ut' | 'district';
  registeredSources: number;
  awaitingReviewSources: number;
  ingestedDocuments: number;
  processedDocuments: number;
  awaitingReviewDocuments: number;
}

export function CoverageSection({ coverage, sources, documents }: Props) {
  const [levelFilter, setLevelFilter] = useState<'all' | 'central' | 'state' | 'ut' | 'district'>('all');
  const [search, setSearch] = useState('');

  const rows = useMemo<CoverageRow[]>(() => {
    const baseMap = new Map<string, { name: string; level: CoverageRow['level'] }>();
    for (const j of INDIA_JURISDICTIONS) {
      baseMap.set(j.code, {
        name: j.name_en,
        level: j.level === 'central' ? 'central' : j.level === 'ut' ? 'ut' : 'state',
      });
    }

    for (const src of sources) {
      if (!baseMap.has(src.jurisdiction_code)) {
        baseMap.set(src.jurisdiction_code, {
          name:
            src.district && src.state
              ? `${src.district} District (${src.state})`
              : src.state || src.jurisdiction_code,
          level:
            src.government_level === 'district' || src.jurisdiction_code.split('-').length >= 3
              ? 'district'
              : src.government_level === 'central'
                ? 'central'
                : 'state',
        });
      }
    }

    for (const code of Object.keys(coverage?.by_jurisdiction || {})) {
      if (!baseMap.has(code)) {
        baseMap.set(code, {
          name: code === 'IN-UP-LKO' ? 'Lucknow District (Uttar Pradesh)' : code,
          level: code.split('-').length >= 3 ? 'district' : 'state',
        });
      }
    }

    return Array.from(baseMap.entries()).map(([code, meta]) => {
      const jurSources = sources.filter((s) => s.jurisdiction_code === code);
      const jurDocs = documents.filter((d) => d.jurisdiction_code === code);
      const processedDocs = jurDocs.filter(
        (d) =>
          d.extraction_status !== 'ocr_failed' &&
          d.extraction_status !== 'failed' &&
          d.extraction_status !== 'empty'
      ).length;
      const backendCounts = coverage?.by_jurisdiction?.[code];

      return {
        code,
        name: meta.name,
        level: meta.level,
        registeredSources: Math.max(jurSources.length, backendCounts?.sources || 0),
        awaitingReviewSources: jurSources.filter(
          (s) => s.verification_status === 'awaiting_review' || s.verification_status === 'unverified'
        ).length,
        ingestedDocuments: Math.max(jurDocs.length, backendCounts?.documents || 0),
        processedDocuments: processedDocs,
        awaitingReviewDocuments: jurDocs.filter((d) => d.verification_status === 'awaiting_review')
          .length,
      };
    });
  }, [coverage, sources, documents]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (levelFilter !== 'all' && r.level !== levelFilter) return false;
      if (!q) return true;
      return r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q);
    });
  }, [rows, levelFilter, search]);

  function renderCoverageStatusBadges(row: CoverageRow) {
    if (row.registeredSources === 0 && row.ingestedDocuments === 0) {
      return (
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge tone="neutral" label="No sources registered" />
          <StatusBadge tone="neutral" label="Coverage not assessed" />
        </div>
      );
    }

    return (
      <div className="flex flex-wrap gap-1.5">
        {row.registeredSources > 0 ? (
          <StatusBadge tone="info" label="Sources registered" />
        ) : null}
        {row.ingestedDocuments > 0 ? (
          <StatusBadge tone="accent" label="Documents ingested" />
        ) : null}
        {row.processedDocuments > 0 ? (
          <StatusBadge tone="safe" label="Documents processed" />
        ) : null}
        {row.awaitingReviewSources > 0 || row.awaitingReviewDocuments > 0 ? (
          <StatusBadge tone="warn" label="Sources awaiting verification" />
        ) : null}
        <StatusBadge tone="neutral" label="Coverage not assessed" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[var(--haq-ink)]">
          All-India Knowledge Coverage
        </h2>
        <p className="text-sm text-[var(--haq-ink-muted)]">
          Registered sources and ingested documents across Central Government, all 28 States, all 8 Union Territories, and district-level feeds.
        </p>
      </div>

      <AlertBanner tone="info" title="Honest Coverage Representation">
        Having one or more registered sources does not mean legal or procedural coverage for that jurisdiction is complete. Haq never reports complete legal coverage for any jurisdiction unless separately verified.
      </AlertBanner>

      <Card padding="sm" className="grid gap-3 md:grid-cols-3">
        <div className="md:col-span-2">
          <label htmlFor="admin-coverage-search" className="sr-only">
            Search jurisdictions
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--haq-ink-subtle)]"
              aria-hidden="true"
            />
            <Input
              id="admin-coverage-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Central, State, UT, or District (e.g. Uttar Pradesh, IN-BR, Lucknow)..."
              className="pl-9"
            />
          </div>
        </div>
        <Select
          aria-label="Filter jurisdictions by level"
          value={levelFilter}
          onChange={(e) =>
            setLevelFilter(e.target.value as 'all' | 'central' | 'state' | 'ut' | 'district')
          }
        >
          <option value="all">All Jurisdictions ({rows.length})</option>
          <option value="central">Central Government</option>
          <option value="state">28 States</option>
          <option value="ut">8 Union Territories</option>
          <option value="district">District-Level Sources</option>
        </Select>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Globe className="h-5 w-5" />}
          title="No matching jurisdictions"
          description="Try another jurisdiction name, code, or clear the level filter."
        />
      ) : (
        <>
          <div className="hidden md:block">
            <Card padding="none" className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <thead className="border-b border-[var(--haq-border)] bg-[var(--haq-surface-muted)] text-xs text-[var(--haq-ink-muted)]">
                  <tr>
                    <th className="px-4 py-3 font-bold">Jurisdiction</th>
                    <th className="px-3 py-3 font-bold">Level</th>
                    <th className="px-3 py-3 font-bold text-right">Registered Sources</th>
                    <th className="px-3 py-3 font-bold text-right">Ingested Docs</th>
                    <th className="px-3 py-3 font-bold text-right">Processed Docs</th>
                    <th className="px-4 py-3 font-bold">Collection & Assessment Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--haq-border)]">
                  {filtered.map((row) => (
                    <tr key={row.code} className="align-top hover:bg-[var(--haq-bg)]/70">
                      <td className="px-4 py-3">
                        <div className="font-bold text-[var(--haq-ink)]">{row.name}</div>
                        <div className="text-xs text-[var(--haq-ink-subtle)]">{row.code}</div>
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold uppercase text-[var(--haq-ink-muted)]">
                        {row.level}
                      </td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums">
                        {row.registeredSources}
                      </td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums">
                        {row.ingestedDocuments}
                      </td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums">
                        {row.processedDocuments}
                      </td>
                      <td className="px-4 py-3">{renderCoverageStatusBadges(row)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>

          <div className="space-y-3 md:hidden">
            {filtered.map((row) => (
              <Card key={row.code} className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[var(--haq-ink)]">{row.name}</h3>
                    <p className="text-xs text-[var(--haq-ink-subtle)]">
                      {row.code} · {row.level.toUpperCase()}
                    </p>
                  </div>
                  <span className="text-xs font-bold tabular-nums text-[var(--haq-ink)]">
                    {row.registeredSources} src / {row.ingestedDocuments} doc
                  </span>
                </div>
                {renderCoverageStatusBadges(row)}
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
