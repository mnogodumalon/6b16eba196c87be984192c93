/**
 * Probestunde im Büro buchen — Wizard für die telefonische / persönliche Buchung einer 30-Minuten-Probestunde.
 * Steps: 1) Instrument → 2) Lehrkraft → 3) Zeitfenster → 4) Termin → 5) Schüler & Kontakt
 *        → 6) Erziehungsberechtigte (nur unter 18) → 7) Bisher gespielt (nur fortgeschritten) → 8) Prüfen & buchen.
 * Reads: lehrkraefte, probestundenzeiten, probestunden_buchungen (Prüfungen vor dem Speichern).
 * Writes: probestunden_buchungen (über useProbestundeImBueroBuchenFlow).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useRef, useState } from 'react';
import { addWeeks, differenceInHours, differenceInYears, parseISO, isValid } from 'date-fns';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldLookup, fieldLookups, fieldRef } from '@/lib/journey';
import type { PlanContext, StepForm } from '@/lib/journey';
import { useProbestundeImBueroBuchenFlow } from '@/lib/journey/flows/ProbestundeImBueroBuchen';
import { tx } from '@/i18n';

const FREE_STATUS = ['storniert', 'abgelehnt'];

export default function ProbestundeImBueroBuchenPage() {
  const [step, setStep] = useState(1);
  const formRef = useRef<StepForm<'probestunden_buchungen'> | null>(null);

  const instrument = String(formRef.current?.get('instrument') ?? '');
  const lehrkraftId = String(formRef.current?.get('lehrkraft') ?? '');

  const flow = useProbestundeImBueroBuchenFlow({
    steps: {
      instrument: 1, lehrkraft: 2, zeitfenster: 3, termin: 4,
      schueler_vorname: 5, schueler_nachname: 5, geburtsdatum: 5, vorkenntnisse: 5, email: 5, telefon: 5,
      erziehungsberechtigter_vorname: 6, erziehungsberechtigter_nachname: 6, einverstaendnis: 6,
      bisher_gespielt: 7,
    },
    items: {
      lehrkraft: r => ({
        id: r.id,
        title: `${fieldText(r, 'vorname')} ${fieldText(r, 'nachname')}`.trim(),
        subtitle: fieldLookups(r, 'instrumente').map(i => i.label).join(', '),
      }),
      zeitfenster: r => ({
        id: r.id,
        title: `${fieldLookup(r, 'wochentag')?.label ?? ''} · ${fieldText(r, 'startzeit')}`,
      }),
    },
    where: {
      lehrkraft: r =>
        r.fields.aktiv !== false &&
        (!instrument || fieldLookups(r, 'instrumente').some(i => i.key === instrument)),
      zeitfenster: r =>
        r.fields.aktiv !== false && (!lehrkraftId || fieldRef(r, 'lehrkraft') === lehrkraftId),
    },
    check: async (ctx: PlanContext) => {
      const f = formRef.current;
      if (!f) return null;
      const termin = String(f.get('termin') ?? '');
      const geb = String(f.get('geburtsdatum') ?? '');
      const inst = String(f.get('instrument') ?? '');
      const vn = String(f.get('schueler_vorname') ?? '').trim().toLowerCase();
      const nn = String(f.get('schueler_nachname') ?? '').trim().toLowerCase();

      const all = await ctx.port.list('probestunden_buchungen', { limit: 1000 });
      const active = all.filter(r => !FREE_STATUS.includes(fieldLookup(r, 'status')?.key ?? ''));

      if (termin && active.some(r => String(r.fields.termin ?? '').slice(0, 16) === termin.slice(0, 16))) {
        return tx('Dieser Termin ist schon vergeben.');
      }

      const t = parseISO(termin);
      if (termin && isValid(t)) {
        const now = new Date();
        if (differenceInHours(t, now) < 48 || t > addWeeks(now, 6)) {
          return tx('Buchen ist frühestens 48 Stunden vorher und höchstens 6 Wochen im Voraus möglich.');
        }
      }

      const g = parseISO(geb);
      if (geb && isValid(g)) {
        const minAge = inst === 'schlagzeug' ? 8 : 5;
        if (differenceInYears(isValid(t) ? t : new Date(), g) < minAge) {
          return tx('Schlagzeug erst ab 8 Jahren, alle anderen Instrumente ab 5 Jahren.');
        }
      }

      const dup = active.some(r =>
        fieldLookup(r, 'instrument')?.key === inst &&
        fieldText(r, 'schueler_vorname').trim().toLowerCase() === vn &&
        fieldText(r, 'schueler_nachname').trim().toLowerCase() === nn &&
        String(r.fields.geburtsdatum ?? '').slice(0, 10) === geb.slice(0, 10),
      );
      if (dup) return tx('Für dieses Kind gibt es für dieses Instrument schon eine Probestunde.');
      return null;
    },
  });

  const form = flow.forms.probestunden_buchungen;
  formRef.current = form;

  const geb = parseISO(String(form.get('geburtsdatum') ?? ''));
  const isMinor = isValid(geb) && differenceInYears(new Date(), geb) < 18;
  const advanced = String(form.get('vorkenntnisse') ?? '') === 'fortgeschritten';

  const validateGuardian = () => {
    const vn = String(form.get('erziehungsberechtigter_vorname') ?? '').trim();
    const nn = String(form.get('erziehungsberechtigter_nachname') ?? '').trim();
    if (!vn || !nn) return tx('Bitte Vor- und Nachname des Erziehungsberechtigten eintragen.');
    if (form.get('einverstaendnis') !== true) return tx('Das Einverständnis des Erziehungsberechtigten ist nötig.');
    return true;
  };

  const lastBeforeReview = advanced ? 7 : isMinor ? 6 : 5;

  return (
    <IntentWizardShell
      title={tx('Probestunde im Büro buchen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Kostenlose 30-Minuten-Probestunde für eine interessierte Person buchen.'),
        needs: [tx('Gewünschtes Instrument'), tx('Name und Geburtsdatum des Schülers'), tx('E-Mail und Telefon')],
      }}
    >
      <WizardStep label={tx('Instrument')} description={tx('Welches Instrument möchte der Schüler ausprobieren?')}>
        <div className="space-y-4">
          <Bound form={form} name="instrument" />
          <StepNav hideBack onNext={() => flow.validateStep(1)} nextStepLabel={tx('Lehrkraft')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Lehrkraft')} description={tx('Wer unterrichtet dieses Instrument?')} needs={['instrument']}>
        <EntitySelectStep
          {...flow.picks.lehrkraft.select}
          {...flow.pick('lehrkraft')}
          avatar="initials"
          searchPlaceholder={tx('Name suchen …')}
          emptyText={tx('Für dieses Instrument ist keine aktive Lehrkraft eingetragen.')}
        />
      </WizardStep>

      <WizardStep label={tx('Zeitfenster')} description={tx('Eines der Probestunden-Zeitfenster der Lehrkraft wählen.')} needs={['lehrkraft']}>
        <EntitySelectStep
          {...flow.picks.zeitfenster.select}
          {...flow.pick('zeitfenster')}
          avatar="none"
          emptyText={tx('Diese Lehrkraft hat aktuell keine aktiven Probestundenzeiten.')}
        />
      </WizardStep>

      <WizardStep label={tx('Termin')} description={tx('Datum und Uhrzeit innerhalb des gewählten Zeitfensters eintragen.')} needs={['zeitfenster']}>
        <div className="space-y-4">
          <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
            {tx('Gewähltes Zeitfenster')}: <b className="text-foreground">{flow.picks.zeitfenster.labelOf(String(form.get('zeitfenster') ?? '')) ?? '—'}</b>
            {' · '}
            {tx('Buchbar ab 48 Stunden vorher bis 6 Wochen im Voraus.')}
          </p>
          <Bound form={form} name="termin" />
          <StepNav onBack={() => setStep(3)} onNext={() => flow.validateStep(4)} nextStepLabel={tx('Schüler')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Schüler')} description={tx('Wer kommt zur Probestunde und wie erreichen wir die Familie?')}>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Bound form={form} name="schueler_vorname" />
            <Bound form={form} name="schueler_nachname" />
          </div>
          <Bound form={form} name="geburtsdatum" />
          <Bound form={form} name="vorkenntnisse" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Bound form={form} name="email" />
            <Bound form={form} name="telefon" />
          </div>
          <StepNav
            onBack={() => setStep(4)}
            onNext={() => flow.validateStep(5)}
            nextStepLabel={lastBeforeReview === 5 ? tx('Prüfen') : isMinor ? tx('Erziehungsberechtigte') : tx('Bisher gespielt')}
          />
        </div>
      </WizardStep>

      <WizardStep
        label={tx('Erziehungsberechtigte')}
        description={tx('Der Schüler ist unter 18 — Erziehungsberechtigten und Einverständnis erfassen.')}
        enabledIf={isMinor}
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Bound form={form} name="erziehungsberechtigter_vorname" />
            <Bound form={form} name="erziehungsberechtigter_nachname" />
          </div>
          <Bound form={form} name="einverstaendnis" />
          <StepNav
            onBack={() => setStep(5)}
            onNext={validateGuardian}
            nextStepLabel={advanced ? tx('Bisher gespielt') : tx('Prüfen')}
          />
        </div>
      </WizardStep>

      <WizardStep
        label={tx('Bisher gespielt')}
        description={tx('Was hat der Schüler bisher gespielt?')}
        enabledIf={advanced}
      >
        <div className="space-y-4">
          <Bound form={form} name="bisher_gespielt" rows={4} />
          <StepNav onBack={() => setStep(isMinor ? 6 : 5)} onNext={() => flow.validateStep(7)} nextStepLabel={tx('Prüfen')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            whatHappensNext={tx('Die Probestunde wird als gebucht eingetragen. Nach dem Termin kannst du sie auswerten.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          title={tx('Probestunde gebucht')}
          next={[
            { label: tx('Weitere Probestunde buchen'), onClick: () => { flow.reset(); setStep(1); } },
            { label: tx('Probestunde auswerten'), href: '#/intents/probestunde-abschliessen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
