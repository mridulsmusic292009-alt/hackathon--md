import { CheckCircle2, SearchCheck } from 'lucide-react';
import type { GuidanceResponse, UILanguage } from '../types';
import { InfoPanel, StatusBadge } from './ui';

interface Props {
  data: GuidanceResponse;
  jurisdictionLabel: string;
  lang: UILanguage;
}

export function ResearchDetailsPanel({ data, jurisdictionLabel, lang }: Props) {
  const isHi = lang === 'hi';

  const hasMultiDoc =
    data.sources.length > 1 ||
    Boolean(data.retrieval_plan?.multi_source_required) ||
    (data.structured_evidence?.length ?? 0) > 1;
  const hasContradictions = Boolean(
    data.contradiction_report?.has_contradictions ||
      (data.conflict_warnings?.length ?? 0) > 0
  );
  const hasOutdated = Boolean(
    data.contradiction_report?.has_outdated_documents ||
      (data.superseded_notices?.length ?? 0) > 0
  );

  const extStatus = data.external_research_report?.provider_status;
  const externalStatusText = (() => {
    if (!data.external_research_report && !data.retrieval_plan?.requires_external_research) {
      return isHi
        ? 'बाहरी लाइव वेब खोज की आवश्यकता नहीं थी — उत्तर सीधे प्रमाणित आधिकारिक संग्रह से मिला।'
        : 'External live web search was not required; relevant rules were found in indexed official sources.';
    }
    if (extStatus === 'live_search_ok') {
      const count = data.external_research_report?.discovered_sources?.length ?? 0;
      return isHi
        ? `सरकारी डोमेन (.gov.in / .nic.in) पर अतिरिक्त खोज की गई (${count} संभावित आधिकारिक लिंक मिले — कृपया स्वयं पुष्टि करें)।`
        : `Checked approved government domains (.gov.in / .nic.in); found ${count} candidate portal link(s) shown separately for direct confirmation.`;
    }
    if (extStatus === 'live_search_disabled' || extStatus === 'provider_unavailable' || extStatus === 'provider_error') {
      return isHi
        ? 'बाहरी लाइव खोज इस समय उपलब्ध नहीं थी; केवल उपलब्ध सत्यापित स्रोतों से उत्तर दिया गया (कोई नकली परिणाम नहीं बनाया गया)।'
        : 'External live research could not be completed right now; only verified available sources were used (nothing was fabricated).';
    }
    return isHi
      ? 'सरकारी पोर्टल खोज स्थिति दर्ज की गई है।'
      : 'External official-domain check was noted in the retrieval plan.';
  })();

  const stages = [
    {
      label: isHi ? '1. समस्या और विषय को समझा गया' : '1. Understood your question & facts',
      done: true,
    },
    {
      label: isHi ? `2. लागू क्षेत्र जांचा गया (${jurisdictionLabel})` : `2. Identified jurisdiction (${jurisdictionLabel})`,
      done: true,
    },
    {
      label: isHi
        ? `3. आधिकारिक स्रोत व दस्तावेज़ देखे गए (${data.sources.length})`
        : `3. Checked official sources & documents (${data.sources.length})`,
      done: true,
    },
    {
      label: isHi
        ? hasMultiDoc
          ? '4. एक से अधिक दस्तावेज़ों का तुलनात्मक मिलान किया गया'
          : '4. दस्तावेज़ की प्रासंगिकता और तारीख जांची गई'
        : hasMultiDoc
          ? '4. Compared multiple relevant documents'
          : '4. Checked document dates & relevance',
      done: true,
    },
    {
      label: isHi ? '5. सरल भाषा में उत्तर तैयार किया गया' : '5. Prepared plain-language explanation',
      done: true,
    },
  ];

  const consultedNames = Array.from(
    new Set(
      data.sources.length > 0
        ? data.sources.map((s) => `${s.title} (${s.issuing_authority})`)
        : (data.structured_evidence ?? []).map(
            (e) => `${e.document_title} (${e.issuing_authority})`
          )
    )
  );

  return (
    <InfoPanel
      collapsible
      defaultOpen={false}
      tone="neutral"
      headingLevel="h2"
      icon={<SearchCheck className="h-5 w-5 text-[var(--haq-admin-teal)]" strokeWidth={1.85} />}
      title={isHi ? 'हमने यह जानकारी कैसे खोज़ी' : 'How we found this information'}
    >
      <div className="space-y-3 text-sm text-[var(--haq-ink)]">
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge
            tone="info"
            label={
              isHi
                ? `${data.sources.length} आधिकारिक स्रोत देखे गए`
                : `${data.sources.length} official source(s) consulted`
            }
          />
          {hasMultiDoc ? (
            <StatusBadge
              tone="accent"
              label={isHi ? 'बहु-दस्तावेज़ मिलान' : 'Multi-document research'}
            />
          ) : null}
          {hasContradictions ? (
            <StatusBadge
              tone="warn"
              label={isHi ? 'असंगति / विरोधाभास मिला' : 'Contradictory material noted'}
            />
          ) : null}
          {hasOutdated ? (
            <StatusBadge
              tone="warn"
              label={isHi ? 'पुराना / बदला हुआ नियम मिला' : 'Historical / updated law noted'}
            />
          ) : null}
        </div>

        <ul className="space-y-1 text-xs leading-relaxed text-[var(--haq-ink-muted)]">
          {stages.map((st) => (
            <li key={st.label} className="flex items-start gap-1.5">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--haq-safe)]" aria-hidden="true" />
              <span>{st.label}</span>
            </li>
          ))}
        </ul>

        <dl className="grid gap-2 text-xs sm:grid-cols-2">
          <div className="rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface)] p-2.5">
            <dt className="font-bold text-[var(--haq-ink)]">
              {isHi ? 'विचार किया गया क्षेत्र (Jurisdiction)' : 'Jurisdiction considered'}
            </dt>
            <dd className="mt-0.5 text-[var(--haq-ink-muted)]">{jurisdictionLabel}</dd>
          </div>
          <div className="rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface)] p-2.5">
            <dt className="font-bold text-[var(--haq-ink)]">
              {isHi ? 'बाहरी आधिकारिक पोर्टल खोज' : 'External official search'}
            </dt>
            <dd className="mt-0.5 text-[var(--haq-ink-muted)]">{externalStatusText}</dd>
          </div>
        </dl>

        {consultedNames.length > 0 && (
          <div className="space-y-1 text-xs">
            <p className="font-bold text-[var(--haq-ink)]">
              {isHi ? 'परामर्श किए गए स्रोत व दस्तावेज़:' : 'Official sources & documents consulted:'}
            </p>
            <ul className="list-disc space-y-0.5 pl-4 text-[var(--haq-ink-muted)]">
              {consultedNames.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </InfoPanel>
  );
}
