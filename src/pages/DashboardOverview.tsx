import { useMemo, useState } from 'react';
import { addMinutes, endOfWeek, format, isBefore, isWithinInterval, parseISO, startOfWeek } from 'date-fns';
import { IconCalendarPlus, IconClockCheck, IconUserPlus, IconCalendarOff, IconFileCheck } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { flowActionFor, countOf } from '@/config/plan';
import type { EnrichedProbestundenBuchungen } from '@/types/enriched';
import { extractRecordId } from '@/services/livingAppsService';
import { formatDateTime, lookupKey } from '@/lib/formatters';
import { dateFnsLocale, tx, appLabel } from '@/i18n';
import { useClock, gruss, namen } from '@/lib/polish';
import { Button } from '@/components/ui/button';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import {
  ResourceTimeline,
  type ResourceEvent,
  type ResourceGroup,
  type ResourceTone,
} from '@/components/widgets/ResourceTimeline';

const BOOK_FLOW = '#/intents/probestunde-im-buero-buchen';
const FLOW_ENTITY = 'probestunden_buchungen';

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { lehrkraefte } = data;
  const clock = useClock();
  const [teacher, setTeacher] = useState<string>('all');

  // Next step per booking: mark "stattgefunden", then "Vertrag". Both belong to the flow.
  const nextStep = (b: EnrichedProbestundenBuchungen): { label: string; go: (() => void) | null } | null => {
    if (!b.fields.stattgefunden) {
      return { label: tx('✓ Stattgefunden'), go: flowActionFor(FLOW_ENTITY, 'stattgefunden', b.record_id, 'true') };
    }
    if (!b.fields.vertrag_abgeschlossen) {
      return { label: tx('✓ Vertrag'), go: flowActionFor(FLOW_ENTITY, 'vertrag_abgeschlossen', b.record_id, 'true') };
    }
    return null;
  };

  const crud = useEntityCrud(data, {
    footer: (top) => {
      if (top.type !== 'probestundenBuchungen') return undefined;
      const step = nextStep(top.record);
      if (!step || !step.go) return undefined;
      const go = step.go;
      return { label: step.label, onClick: () => { go(); } };
    },
  });
  const buchungen = crud.enriched.probestundenBuchungen;

  const active = useMemo(
    () => buchungen.filter(b => {
      const s = lookupKey(b.fields.status);
      return !!b.fields.termin && s !== 'abgelehnt' && s !== 'storniert';
    }),
    [buchungen],
  );

  const teacherActive = useMemo(
    () => lehrkraefte.filter(l => l.fields.aktiv !== false),
    [lehrkraefte],
  );

  const scoped = useMemo(
    () => active.filter(b => teacher === 'all' || extractRecordId(b.fields.lehrkraft) === teacher),
    [active, teacher],
  );

  const byTeacherThenTime = (a: EnrichedProbestundenBuchungen, b: EnrichedProbestundenBuchungen) =>
    a.lehrkraftName.localeCompare(b.lehrkraftName) || (a.fields.termin ?? '').localeCompare(b.fields.termin ?? '');

  const nowKey = format(clock, "yyyy-MM-dd'T'HH:mm");
  const isPast = (b: EnrichedProbestundenBuchungen) => (b.fields.termin ?? '') < nowKey;

  const upcoming = useMemo(
    () => scoped.filter(b => !isPast(b)).sort(byTeacherThenTime),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scoped, nowKey],
  );
  const unmarked = useMemo(
    () => scoped.filter(b => isPast(b) && !b.fields.stattgefunden).sort(byTeacherThenTime),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scoped, nowKey],
  );
  const noContract = useMemo(
    () => scoped.filter(b => b.fields.stattgefunden && !b.fields.vertrag_abgeschlossen).sort(byTeacherThenTime),
    [scoped],
  );

  const held = active.filter(b => b.fields.stattgefunden);
  const signed = held.filter(b => b.fields.vertrag_abgeschlossen);
  const rate = held.length > 0 ? Math.round((signed.length / held.length) * 100) : 0;

  const weekStart = startOfWeek(clock, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(clock, { weekStartsOn: 1 });
  const thisWeek = active.filter(b => {
    try { return isWithinInterval(parseISO(b.fields.termin!), { start: weekStart, end: weekEnd }); } catch { return false; }
  });
  const nextOne = active.filter(b => !isPast(b)).sort((a, b) => (a.fields.termin ?? '').localeCompare(b.fields.termin ?? ''))[0];

  const groups = useMemo<ResourceGroup[]>(
    () => teacherActive
      .filter(l => teacher === 'all' || l.record_id === teacher)
      .map(l => ({ key: l.record_id, label: `${l.fields.vorname ?? ''} ${l.fields.nachname ?? ''}`.trim() })),
    [teacherActive, teacher],
  );

  const events = useMemo<ResourceEvent[]>(
    () => scoped.flatMap(b => {
      const group = extractRecordId(b.fields.lehrkraft);
      if (!group) return [];
      const start = b.fields.termin!.slice(0, 16);
      let end = start;
      try { end = format(addMinutes(parseISO(start), 30), "yyyy-MM-dd'T'HH:mm"); } catch { /* keep start */ }
      const past = start < nowKey;
      const tone: ResourceTone = b.fields.vertrag_abgeschlossen ? 'success'
        : b.fields.stattgefunden ? 'default'
        : past ? 'warning' : 'primary';
      return [{
        id: `buchung:${b.record_id}`,
        start,
        end,
        title: `${b.fields.schueler_vorname ?? ''} ${b.fields.schueler_nachname ?? ''}`.trim(),
        subtitle: b.fields.instrument?.label,
        tone,
        group,
      }];
    }),
    [scoped, nowKey],
  );

  const openBuchung = (id: string) => {
    const r = buchungen.find(x => x.record_id === id);
    if (r) crud.probestundenBuchungen.openDetail(r);
  };

  const rowOf = (b: EnrichedProbestundenBuchungen) => {
    const step = nextStep(b);
    const name = `${b.fields.schueler_vorname ?? ''} ${b.fields.schueler_nachname ?? ''}`.trim();
    return {
      id: b.record_id,
      title: name,
      secondLine: (
        <>
          <span className="font-medium">{b.lehrkraftName}</span>
          <span className="text-muted-foreground"> · {formatDateTime(b.fields.termin)} · {b.fields.instrument?.label}</span>
        </>
      ),
      action: step && step.go ? { label: step.label, onClick: step.go } : undefined,
    };
  };

  const namesUpcoming = namen(upcoming.map(b => b.fields.schueler_vorname ?? ''));
  const context = upcoming.length > 0
    ? (nextOne
      ? tx`Als Nächstes kommt ${nextOne.fields.schueler_vorname ?? ''} zu ${nextOne.lehrkraftName} (${formatDateTime(nextOne.fields.termin)}) — insgesamt anstehend: ${namesUpcoming}.`
      : tx`Anstehend: ${namesUpcoming}.`)
    : unmarked.length > 0
      ? tx`Noch offen zum Abhaken: ${namen(unmarked.map(b => b.fields.schueler_vorname ?? ''))}.`
      : noContract.length > 0
        ? tx`Nach der Probestunde noch ohne Vertrag: ${namen(noContract.map(b => b.fields.schueler_vorname ?? ''))}.`
        : tx`Aktuell sind keine Probestunden offen — neue Buchungen erscheinen hier automatisch.`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="text-sm text-muted-foreground">{context}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <a href={BOOK_FLOW}><IconCalendarPlus size={16} className="shrink-0" /> {tx('Probestunde buchen')}</a>
          </Button>
          {crud.lehrkraefte.canWrite && (
            <Button size="sm" variant="outline" onClick={() => crud.lehrkraefte.openCreate()}>
              <IconUserPlus size={16} className="shrink-0" /> {tx('Lehrkraft')}
            </Button>
          )}
          {crud.probestundenzeiten.canWrite && (
            <Button size="sm" variant="outline" onClick={() => crud.probestundenzeiten.openCreate()}>
              <IconClockCheck size={16} className="shrink-0" /> {tx('Zeit')}
            </Button>
          )}
          {crud.sperrzeiten.canWrite && (
            <Button size="sm" variant="outline" onClick={() => crud.sperrzeiten.openCreate()}>
              <IconCalendarOff size={16} className="shrink-0" /> {tx('Sperrzeit')}
            </Button>
          )}
        </div>
      </div>

      {teacherActive.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={appLabel('lehrkraefte')}>
          <Button size="sm" variant={teacher === 'all' ? 'default' : 'outline'} onClick={() => setTeacher('all')}>
            {tx('Alle Lehrkräfte')}
          </Button>
          {teacherActive.map(l => (
            <Button
              key={l.record_id}
              size="sm"
              variant={teacher === l.record_id ? 'default' : 'outline'}
              onClick={() => setTeacher(t => (t === l.record_id ? 'all' : l.record_id))}
            >
              {`${l.fields.vorname ?? ''} ${l.fields.nachname ?? ''}`.trim()}
            </Button>
          ))}
        </div>
      )}

      <DashboardGrid
        variant="wide"
        kpis={
          <StatStrip>
            <StatStripItem
              title={tx('Diese Woche')}
              value={thisWeek.length}
              icon={<IconCalendarPlus size={18} className="text-muted-foreground" />}
            />
            <StatStripItem
              title={tx('Vertragsquote')}
              value={held.length > 0 ? `${rate} %` : '–'}
              icon={<IconFileCheck size={18} className="text-muted-foreground" />}
              tone={held.length > 0 && rate >= 50 ? 'success' : 'default'}
            />
          </StatStrip>
        }
        primary={
          <ResourceTimeline
            events={events}
            groups={groups}
            axis="day"
            defaultRange="week"
            defaultDate={clock}
            locale={dateFnsLocale()}
            onEventClick={ev => openBuchung(ev.id.split(':')[1] ?? '')}
            renderEvent={(ev, meta) => (
              <div className="flex min-w-0 items-center gap-1 truncate text-xs">
                {meta.isStart && <span className="truncate font-medium">{ev.title}</span>}
              </div>
            )}
          />
        }
        aside={
          <>
            <WorkList
              title={tx('Anstehend')}
              items={upcoming.map(rowOf)}
              max={6}
              onItemClick={openBuchung}
              empty={{ text: tx('Keine gebuchten Probestunden in Sicht.'), action: { label: tx('Probestunde buchen'), onClick: () => { window.location.hash = BOOK_FLOW.slice(1); } } }}
            />
            <WorkList
              title={tx('Noch nicht abgehakt')}
              items={unmarked.map(rowOf)}
              max={6}
              onItemClick={openBuchung}
              empty={{ text: tx('Alle vergangenen Probestunden sind abgehakt.') }}
            />
            <WorkList
              title={tx('Ohne Vertrag')}
              items={noContract.map(rowOf)}
              max={6}
              onItemClick={openBuchung}
              empty={{ text: signed.length > 0 ? tx`${countOf(FLOW_ENTITY, signed.length, appLabel('probestunden_buchungen'))} mit Vertrag — nichts offen.` : tx('Noch keine stattgefundene Probestunde ohne Vertrag.') }}
            />
          </>
        }
      />
      {crud.surfaces}
    </div>
  );
}
