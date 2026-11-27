import { AlertTriangle, ArrowRight, PhoneCall, ShieldCheck } from 'lucide-react';
import type { EmergencyResponse, UILanguage } from '../types';
import { Button, Card, StatusBadge } from './ui';

interface Props {
  data: EmergencyResponse;
  lang: UILanguage;
  onContinueToLegalInfo: () => void;
}

export function EmergencyBanner({ data, lang, onContinueToLegalInfo }: Props) {
  const isHi = lang === 'hi';

  return (
    <Card
      as="section"
      tone="danger"
      padding="lg"
      role="alert"
      aria-live="assertive"
      className="space-y-5 border-2"
    >
      <div className="flex items-start gap-3.5">
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[var(--haq-radius-md)] bg-[var(--haq-danger)] text-[var(--haq-danger-ink)]"
          aria-hidden="true"
        >
          <AlertTriangle className="h-6 w-6" strokeWidth={1.85} />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <StatusBadge
            tone="danger"
            icon={<AlertTriangle className="h-4 w-4" strokeWidth={1.85} />}
            label={isHi ? 'तुरंत सहायता / आपातकाल' : 'IMMEDIATE SAFETY FIRST'}
          />
          <h2 className="text-xl font-extrabold leading-snug text-[var(--haq-ink)]">
            {data.summary}
          </h2>
          <p className="max-w-[var(--haq-measure-prose)] text-sm leading-relaxed text-[var(--haq-danger-surface-ink)] sm:text-base">
            {data.safety_message}
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {data.emergency_contacts.map((contact) => (
          <a
            key={contact.id}
            href={contact.phone_number ? `tel:${contact.phone_number}` : contact.official_source_url}
            className="flex min-h-[72px] flex-col justify-between rounded-[var(--haq-radius-lg)] bg-[var(--haq-danger)] p-4 text-[var(--haq-danger-ink)] shadow-[var(--haq-shadow-sm)] transition-colors hover:bg-[var(--haq-danger-hover)]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-2xl font-black tracking-wide tabular-nums">
                {contact.phone_number || (isHi ? 'सहायता' : 'Help')}
              </span>
              <PhoneCall className="h-6 w-6 shrink-0" strokeWidth={1.85} aria-hidden="true" />
            </div>
            <span className="mt-1.5 text-sm font-semibold leading-snug">
              {isHi ? contact.service_name_hi : contact.service_name_en}
            </span>
          </a>
        ))}
      </div>

      <Card surface="default" padding="md" className="space-y-2.5">
        <h3 className="flex items-center gap-2 text-base font-bold leading-snug text-[var(--haq-ink)]">
          <ShieldCheck
            className="h-5 w-5 shrink-0 text-[var(--haq-safe)]"
            strokeWidth={1.85}
            aria-hidden="true"
          />
          <span>{isHi ? 'अभी क्या करें (सुरक्षित कदम)' : 'Immediate Safe Steps'}</span>
        </h3>
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[var(--haq-ink)] sm:text-base">
          {data.immediate_steps.map((step, idx) => (
            <li key={idx}>{step}</li>
          ))}
        </ol>
      </Card>

      {data.can_continue_to_legal_info && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-[var(--haq-danger-surface-ink)] sm:text-sm">
            {data.limitations[0]}
          </p>
          <Button
            variant="secondary"
            size="lg"
            onClick={onContinueToLegalInfo}
            rightIcon={<ArrowRight className="h-4 w-4" strokeWidth={1.85} />}
            className="shrink-0"
          >
            {isHi
              ? 'मैं अभी सुरक्षित हूँ — कानूनी विकल्प देखें'
              : 'I am safe right now — view legal options'}
          </Button>
        </div>
      )}
    </Card>
  );
}
