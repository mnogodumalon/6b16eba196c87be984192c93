/**
 * Probestunde auswerten — 4-Schritt-Wizard.
 * Steps: 1) Vergangene Probestunde wählen → 2) Stattgefunden? → 3) Vertrag abgeschlossen? → 4) Prüfen & speichern.
 * Reads: probestunden_buchungen. Writes: probestunden_buchungen (update: stattgefunden, vertrag_abgeschlossen).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldLookup, fieldDate, nowIso } from '@/lib/journey';
import type { JourneyRecord } from '@/lib/journey';
import { useProbestundeAbschliessenFlow } from '@/lib/journey/flows/ProbestundeAbschliessen';
import { tx } from '@/i18n';

const isPastBooking = (r: JourneyRecord) => {
  const termin = fieldDate(r, 'termin');
  const status = fieldLookup(r, 'status')?.key;
  return Boolean(termin) && String(termin) < nowIso() && (status === undefined || status === 'gebucht');
};

export default function ProbestundeAbschliessenPage() {
  const [step, setStep] = useState(1);
  const flow = useProbestundeAbschliessenFlow({
    steps: { probestunden_buchungen: 1, stattgefunden: 2, vertrag_abgeschlossen: 3 },
    items: {
      probestunden_buchungen: (r, ctx) => ({
        id: r.id,
        title: `${fieldText(r, 'schueler_vorname')} ${fieldText(r, 'schueler_nachname')}`.trim(),
        subtitle: [fieldDate(r, 'termin')?.replace('T', ' '), fieldLookup(r, 'instrument')?.label, ctx.ref('lehrkraft')]
          .filter(Boolean)
          .join(' · '),
      }),
    },
    where: { probestunden_buchungen: isPastBooking },
  });

  return (
    <IntentWizardShell
      title={tx('Probestunde auswerten')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Halte fest, ob die Probestunde stattgefunden hat und ob ein Vertrag folgte.'),
        needs: [tx('Name des Schülers'), tx('Ergebnis der Probestunde')],
      }}
    >
      <WizardStep label={tx('Probestunde')} description={tx('Wähle die Probestunde, die schon vorbei ist.')}>
        <EntitySelectStep
          {...flow.picks.probestunden_buchungen.select}
          {...flow.pick('probestunden_buchungen')}
          searchPlaceholder={tx('Name des Schülers …')}
          emptyText={tx('Keine vergangene, gebuchte Probestunde gefunden.')}
        />
      </WizardStep>
      <WizardStep
        label={tx('Stattgefunden')}
        description={tx('Hat die Probestunde wirklich stattgefunden?')}
        needs={['probestunden_buchungen']}
      >
        <div className="space-y-4">
          <Bound form={flow.forms.probestunden_buchungen} name="stattgefunden" />
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Vertrag')}
          />
        </div>
      </WizardStep>
      <WizardStep
        label={tx('Vertrag')}
        description={tx('Wurde danach ein Vertrag abgeschlossen?')}
        needs={['probestunden_buchungen']}
      >
        <div className="space-y-4">
          <Bound form={flow.forms.probestunden_buchungen} name="vertrag_abgeschlossen" />
          <StepNav
            onBack={() => setStep(2)}
            onNext={() => flow.validateStep(3)}
            nextStepLabel={tx('Prüfen')}
          />
        </div>
      </WizardStep>
      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            whatHappensNext={tx('Die Probestunde wird entsprechend markiert.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          next={[
            { label: tx('Weitere Probestunde auswerten'), onClick: () => { flow.reset(); setStep(1); } },
            { label: tx('Probestunde im Büro buchen'), href: '#/intents/probestunde-im-buero-buchen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
