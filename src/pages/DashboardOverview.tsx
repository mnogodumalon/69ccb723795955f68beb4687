import { useState, useMemo } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichRechnungen } from '@/lib/enrich';
import type { EnrichedRechnungen } from '@/types/enriched';
import type { Kunden } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { AI_PHOTO_SCAN } from '@/config/ai-features';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { RechnungenDialog } from '@/components/dialogs/RechnungenDialog';
import { KundenDialog } from '@/components/dialogs/KundenDialog';
import {
  IconAlertCircle,
  IconPlus,
  IconPencil,
  IconTrash,
  IconReceipt,
  IconUsers,
  IconClock,
  IconCircleCheck,
  IconAlertTriangle,
  IconFileText,
  IconRocket,
  IconChevronRight,
  IconCurrencyEuro,
} from '@tabler/icons-react';

const STATUS_COLUMNS = [
  { key: 'entwurf', label: 'Entwurf', color: 'text-muted-foreground', bg: 'bg-muted/60', headerText: 'text-foreground/60' },
  { key: 'versendet', label: 'Versendet', color: 'text-blue-600', bg: 'bg-blue-50', headerText: 'text-blue-700' },
  { key: 'bezahlt', label: 'Bezahlt', color: 'text-green-600', bg: 'bg-green-50', headerText: 'text-green-700' },
  { key: 'ueberfaellig', label: 'Überfällig', color: 'text-red-600', bg: 'bg-red-50', headerText: 'text-red-700' },
] as const;

export default function DashboardOverview() {
  const {
    kunden, rechnungen,
    kundenMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedRechnungen = enrichRechnungen(rechnungen, { kundenMap });

  const [activeTab, setActiveTab] = useState<'rechnungen' | 'kunden'>('rechnungen');
  const [rechnungDialogOpen, setRechnungDialogOpen] = useState(false);
  const [editRechnung, setEditRechnung] = useState<EnrichedRechnungen | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EnrichedRechnungen | null>(null);
  const [kundenDialogOpen, setKundenDialogOpen] = useState(false);
  const [editKunde, setEditKunde] = useState<Kunden | null>(null);
  const [searchKunden, setSearchKunden] = useState('');

  const byStatus = useMemo(() => {
    const map: Record<string, EnrichedRechnungen[]> = {};
    for (const col of STATUS_COLUMNS) map[col.key] = [];
    for (const r of enrichedRechnungen) {
      const key = r.fields.status?.key ?? 'entwurf';
      if (map[key] !== undefined) map[key].push(r);
      else map['entwurf'].push(r);
    }
    return map;
  }, [enrichedRechnungen]);

  const filteredKunden = useMemo(() => {
    const q = searchKunden.toLowerCase();
    if (!q) return kunden;
    return kunden.filter(k =>
      [k.fields.vorname, k.fields.nachname, k.fields.firma, k.fields.email]
        .some(v => v?.toLowerCase().includes(q))
    );
  }, [kunden, searchKunden]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const handleCreateRechnung = () => {
    setEditRechnung(null);
    setRechnungDialogOpen(true);
  };
  const handleEditRechnung = (r: EnrichedRechnungen) => {
    setEditRechnung(r);
    setRechnungDialogOpen(true);
  };
  const handleDeleteRechnung = async () => {
    if (!deleteTarget) return;
    await LivingAppsService.deleteRechnungenEntry(deleteTarget.record_id);
    setDeleteTarget(null);
    fetchAll();
  };
  const handleCreateKunde = () => {
    setEditKunde(null);
    setKundenDialogOpen(true);
  };
  const handleEditKunde = (k: Kunden) => {
    setEditKunde(k);
    setKundenDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Workflows */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <IconRocket size={18} className="text-primary shrink-0" />
          <h2 className="text-sm font-semibold text-foreground">Workflows</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href="#/intents/rechnung-erstellen"
            className="flex items-center gap-4 bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow group"
          >
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <IconReceipt size={18} className="text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-sm text-foreground">Rechnung erstellen</p>
              <p className="text-xs text-muted-foreground truncate">Kunden wählen, Rechnung anlegen & versenden</p>
            </div>
            <IconChevronRight size={16} className="text-muted-foreground shrink-0 group-hover:text-foreground transition-colors" />
          </a>
          <a
            href="#/intents/zahlungseingang"
            className="flex items-center gap-4 bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow group"
          >
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <IconCurrencyEuro size={18} className="text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-sm text-foreground">Zahlungseingang erfassen</p>
              <p className="text-xs text-muted-foreground truncate">Offene Rechnungen als bezahlt markieren</p>
            </div>
            <IconChevronRight size={16} className="text-muted-foreground shrink-0 group-hover:text-foreground transition-colors" />
          </a>
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Übersicht</h1>
          <p className="text-sm text-muted-foreground">
            {rechnungen.length} {rechnungen.length === 1 ? 'Rechnung' : 'Rechnungen'} · {kunden.length} {kunden.length === 1 ? 'Kunde' : 'Kunden'}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={handleCreateKunde}>
            <IconPlus size={15} className="shrink-0 mr-1" />
            <span className="hidden sm:inline">Neuer Kunde</span>
            <span className="sm:hidden">Kunde</span>
          </Button>
          <Button size="sm" onClick={handleCreateRechnung}>
            <IconPlus size={15} className="shrink-0 mr-1" />
            <span className="hidden sm:inline">Neue Rechnung</span>
            <span className="sm:hidden">Rechnung</span>
          </Button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Entwürfe"
          value={String(byStatus['entwurf'].length)}
          description="Noch nicht versendet"
          icon={<IconFileText size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Versendet"
          value={String(byStatus['versendet'].length)}
          description="Warten auf Zahlung"
          icon={<IconClock size={18} className="text-blue-500" />}
        />
        <StatCard
          title="Bezahlt"
          value={String(byStatus['bezahlt'].length)}
          description="Erfolgreich beglichen"
          icon={<IconCircleCheck size={18} className="text-green-500" />}
        />
        <StatCard
          title="Überfällig"
          value={String(byStatus['ueberfaellig'].length)}
          description="Handlungsbedarf"
          icon={<IconAlertTriangle size={18} className="text-red-500" />}
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-0 border-b border-border">
        <button
          onClick={() => setActiveTab('rechnungen')}
          className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'rechnungen'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <IconReceipt size={15} className="shrink-0" />
          Rechnungen
        </button>
        <button
          onClick={() => setActiveTab('kunden')}
          className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'kunden'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <IconUsers size={15} className="shrink-0" />
          Kunden
        </button>
      </div>

      {/* Kanban Board */}
      {activeTab === 'rechnungen' && (
        <div className="overflow-x-auto pb-4 -mx-1 px-1">
          <div className="flex gap-3 min-w-[640px]">
            {STATUS_COLUMNS.map(col => (
              <div key={col.key} className="flex-1 min-w-[200px] flex flex-col">
                {/* Column Header */}
                <div className={`rounded-t-xl px-3 py-2.5 flex items-center justify-between ${col.bg}`}>
                  <span className={`text-xs font-bold uppercase tracking-wider ${col.headerText}`}>
                    {col.label}
                  </span>
                  <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full bg-white/60 ${col.headerText}`}>
                    {byStatus[col.key].length}
                  </span>
                </div>

                {/* Cards */}
                <div className="bg-muted/20 border border-t-0 border-border rounded-b-xl flex-1 min-h-[180px] p-2 flex flex-col gap-2">
                  {byStatus[col.key].length === 0 && (
                    <div className="flex-1 flex items-center justify-center text-xs text-muted-foreground py-6">
                      Keine Einträge
                    </div>
                  )}
                  {byStatus[col.key].map(r => (
                    <RechnungCard
                      key={r.record_id}
                      rechnung={r}
                      onEdit={() => handleEditRechnung(r)}
                      onDelete={() => setDeleteTarget(r)}
                    />
                  ))}
                  <button
                    onClick={handleCreateRechnung}
                    className="flex items-center gap-1.5 px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors w-full mt-auto"
                  >
                    <IconPlus size={13} className="shrink-0" />
                    Neue Rechnung
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Kunden Liste */}
      {activeTab === 'kunden' && (
        <div className="space-y-4">
          <input
            type="text"
            placeholder="Name, Firma oder E-Mail suchen…"
            value={searchKunden}
            onChange={e => setSearchKunden(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring placeholder:text-muted-foreground"
          />

          {filteredKunden.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
              <IconUsers size={48} stroke={1.5} />
              <p className="text-sm">{searchKunden ? 'Keine Kunden gefunden' : 'Noch keine Kunden angelegt'}</p>
              {!searchKunden && (
                <Button size="sm" onClick={handleCreateKunde}>
                  <IconPlus size={15} className="mr-1 shrink-0" /> Ersten Kunden anlegen
                </Button>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredKunden.map(k => (
              <KundeCard
                key={k.record_id}
                kunde={k}
                rechnungenCount={enrichedRechnungen.filter(r => r.fields.kunde?.includes(k.record_id)).length}
                onEdit={() => handleEditKunde(k)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Dialogs */}
      <RechnungenDialog
        open={rechnungDialogOpen}
        onClose={() => setRechnungDialogOpen(false)}
        onSubmit={async (fields) => {
          if (editRechnung) {
            await LivingAppsService.updateRechnungenEntry(editRechnung.record_id, fields);
          } else {
            await LivingAppsService.createRechnungenEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editRechnung?.fields}
        kundenList={kunden}
        enablePhotoScan={AI_PHOTO_SCAN['Rechnungen']}
      />

      <KundenDialog
        open={kundenDialogOpen}
        onClose={() => setKundenDialogOpen(false)}
        onSubmit={async (fields) => {
          if (editKunde) {
            await LivingAppsService.updateKundenEntry(editKunde.record_id, fields);
          } else {
            await LivingAppsService.createKundenEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editKunde?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Kunden']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Rechnung löschen"
        description={`Soll die Rechnung${deleteTarget?.fields.rechnungsnummer ? ` "${deleteTarget.fields.rechnungsnummer}"` : ''} wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden.`}
        onConfirm={handleDeleteRechnung}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function RechnungCard({
  rechnung,
  onEdit,
  onDelete,
}: {
  rechnung: EnrichedRechnungen;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const isUeberfaellig = rechnung.fields.status?.key === 'ueberfaellig';

  return (
    <div
      className={`bg-background rounded-lg border p-3 flex flex-col gap-2 ${
        isUeberfaellig ? 'border-red-200' : 'border-border'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold truncate leading-snug">
            {rechnung.kundeName || '—'}
          </p>
          <p className="text-xs text-muted-foreground truncate">
            {rechnung.fields.rechnungsnummer || 'Keine Nummer'}
          </p>
        </div>
        <div className="flex gap-0.5 shrink-0">
          <button
            onClick={onEdit}
            className="p-1.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
            title="Bearbeiten"
          >
            <IconPencil size={13} />
          </button>
          <button
            onClick={onDelete}
            className="p-1.5 rounded hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
            title="Löschen"
          >
            <IconTrash size={13} />
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
        {rechnung.fields.rechnungsdatum && (
          <span>{formatDate(rechnung.fields.rechnungsdatum)}</span>
        )}
        {rechnung.fields.faelligkeitsdatum && (
          <span className={isUeberfaellig ? 'text-red-500 font-medium' : ''}>
            Fällig: {formatDate(rechnung.fields.faelligkeitsdatum)}
          </span>
        )}
      </div>
    </div>
  );
}

function KundeCard({
  kunde,
  rechnungenCount,
  onEdit,
}: {
  kunde: Kunden;
  rechnungenCount: number;
  onEdit: () => void;
}) {
  const name =
    [kunde.fields.vorname, kunde.fields.nachname].filter(Boolean).join(' ') ||
    kunde.fields.firma ||
    '—';
  const initial = name[0]?.toUpperCase() ?? '?';

  return (
    <div className="bg-background rounded-xl border border-border p-4 flex flex-col gap-2 overflow-hidden">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
          <span className="text-sm font-bold text-primary">{initial}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-sm truncate">{name}</p>
          {kunde.fields.firma &&
            (kunde.fields.vorname || kunde.fields.nachname) && (
              <p className="text-xs text-muted-foreground truncate">{kunde.fields.firma}</p>
            )}
        </div>
        <button
          onClick={onEdit}
          className="p-1.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground shrink-0"
          title="Bearbeiten"
        >
          <IconPencil size={14} />
        </button>
      </div>

      {kunde.fields.email && (
        <a
          href={`mailto:${kunde.fields.email}`}
          className="text-xs text-primary truncate hover:underline"
          onClick={e => e.stopPropagation()}
        >
          {kunde.fields.email}
        </a>
      )}
      {kunde.fields.telefon && (
        <p className="text-xs text-muted-foreground truncate">{kunde.fields.telefon}</p>
      )}

      <div className="flex items-center gap-1.5 text-xs text-muted-foreground pt-1 border-t border-border/50 mt-auto">
        <IconReceipt size={13} className="shrink-0" />
        <span>
          {rechnungenCount} {rechnungenCount === 1 ? 'Rechnung' : 'Rechnungen'}
        </span>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">{error.message}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Erneut versuchen
      </Button>
    </div>
  );
}
