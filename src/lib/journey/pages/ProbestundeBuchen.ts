/**
 * useProbestundeBuchenPage — the workings of the public page „probestunde-buchen“, generated from the plan.
 *
 * Interessenten und Eltern buchen ohne Login eine kostenlose 30-Minuten-Probestunde: erst das Instrument wählen, dann nur die Lehrkräfte, die es unterrichten, dann deren freie Zeitfenster und den Termin. Die Seite zeigt, welche Termine schon vergeben sind und welche Sperrzeiten (Schulferien, Feiertage) gelten, ohne Daten der Schüler. Erziehungsberechtigter und Einverständnis werden nur bei Schülern unter 18 abgefragt, das Freitextfeld nur bei Vorkenntnissen „fortgeschritten“.
 *
 * A surface draws what this returns and nothing else: it loads no config, makes no port,
 * reads no link and sends nothing itself.
 *
 *   const page = useProbestundeBuchenPage();
 *   switch (page.state) { case 'open': …; case 'sent': …; case 'empty': …; … }
 *
 * States: loading · unavailable (not published, or it could not be read — `retry`) ·
 * missing-link (opened without its record, or the record is gone) · empty (nothing to answer
 * right now) · open (the visitor makes the entry) · sent (just sent — `entry.another()`).
 */
import type { JourneyRecord } from '@/lib/journey';
import { usePublicEntry, type PublicEntryView } from '@/lib/journey/usePublicEntry';
import type { EntityKey } from '@/lib/journey/rules';
import type { PublicPageBase } from '@/lib/journey/usePublicPage';
import { frameHeading, frameState, usePageFacts, usePageFrame } from '@/lib/journey/pageFrame';
import { ENTRIES } from '@/config/entries';

export const ProbestundeBuchenSlug = 'probestunde-buchen';

export type ProbestundeBuchenState = 'loading' | 'unavailable' | 'missing-link' | 'empty' | 'open' | 'sent';
export type ProbestundeBuchenFactKey = never;

export interface ProbestundeBuchenFact {
  key: ProbestundeBuchenFactKey;
  /** the field's label in the structure */
  label: string;
  /** the value as text (dates and choices formatted); never empty — an empty field is no fact */
  text: string;
}

export interface ProbestundeBuchenPage {
  state: ProbestundeBuchenState;
  /** the link record's name, else the page's own title */
  heading: string;
  /** the page's sentence under the heading (the owner's words, Seitenverwaltung) */
  lead: string;
  /** what the page says about its link record, in the plan's order; only filled fields */
  facts: ProbestundeBuchenFact[];
  fact(key: ProbestundeBuchenFactKey): string;
  /** the link record, once read */
  record: JourneyRecord | null;
  /** the entry: the shown record, the visitor's input and send, what was sent, the entries so far */
  entry: PublicEntryView;
  retry(): void;
  base: PublicPageBase;
}

const FACTS: Array<{ key: ProbestundeBuchenFactKey; label: string }> = [];
const HEAD: EntityKey | null = null;
/** the design's steps: the visitor fields each step asks — [] = one card (checked against the page before the code) */
const STEPS: string[][] = [["instrument", "zeitfenster", "termin"], ["schueler_vorname", "schueler_nachname", "geburtsdatum", "vorkenntnisse", "bisher_gespielt"], ["email", "telefon", "erziehungsberechtigter_vorname", "erziehungsberechtigter_nachname", "einverstaendnis"]];
/** the design's last step „Alles richtig?“ before the send */
const REVIEW = true;

export function useProbestundeBuchenPage(): ProbestundeBuchenPage {
  // the frame (base, door, link record, facts), then the page's one section with its send
  const frame = usePageFrame(ProbestundeBuchenSlug, HEAD);
  const { base, record } = frame;
  const entry = usePublicEntry({ port: base.port, spec: ENTRIES[ProbestundeBuchenSlug], linkedId: base.linkedId, draftKey: ProbestundeBuchenSlug, steps: STEPS, review: REVIEW });
  const { facts, fact } = usePageFacts(record, FACTS);
  const state: ProbestundeBuchenState = frameState(base, frame.head)
    ?? (entry.status === 'loading' ? 'loading'
      : entry.status === 'error' ? 'unavailable'
        : entry.status === 'done' ? 'sent'
          : entry.status === 'empty' ? 'empty' : 'open');
  return {
    state,
    heading: frameHeading(base, record, null),
    lead: base.description,
    facts,
    fact,
    record,
    entry,
    retry: () => { frame.reloadHead(); entry.reload(); },
    base,
  };
}
