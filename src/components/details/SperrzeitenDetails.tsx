import type { Sperrzeiten } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { usePermissions } from '@/lib/permissions';

export interface SperrzeitenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Sperrzeiten;
}

export function SperrzeitenDetails({
  record,
}: SperrzeitenDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('sperrzeiten', 'bezeichnung')} value={record.fields.bezeichnung} format="text" />
        <RecordField label={fieldLabel('sperrzeiten', 'art')} value={record.fields.art} format="pill" />
        <RecordField label={fieldLabel('sperrzeiten', 'startdatum')} value={record.fields.startdatum} format="date" />
        <RecordField label={fieldLabel('sperrzeiten', 'enddatum')} value={record.fields.enddatum} format="date" />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.SPERRZEITEN} recordId={record.record_id} readOnly={!perms.canWrite('sperrzeiten')} />
    </>
  );
}
