import { useState, useEffect } from 'react';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { StatusBadge } from '@/components/StatusBadge';
import type { Kunden, Rechnungen } from '@/types/app';
import { LivingAppsService, extractRecordId } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { Button } from '@/components/ui/button';
import { IconArrowLeft, IconCircleCheck, IconReceipt } from '@tabler/icons-react';

type TabFilter = 'alle' | 'versendet' | 'ueberfaellig';

export default function ZahlungseingangPage() {
  const [kunden, setKunden] = useState<Kunden[]>([]);
  const [rechnungen, setRechnungen] = useState<Rechnungen[]>([]);
  const [kundenMap, setKundenMap] = useState<Map<string, Kunden>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedRechnungId, setSelectedRechnungId] = useState<string | null>(null);
  const [tabFilter, setTabFilter] = useState<TabFilter>('alle');
  const [saving, setSaving] = useState(false);

  const fetchAll = () => {
    setLoading(true);
    Promise.all([LivingAppsService.getRechnungen(), LivingAppsService.getKunden()])
      .then(([r, k]) => {
        setRechnungen(r);
        setKunden(k);
        const map = new Map<string, Kunden>();
        k.forEach(kunde => map.set(kunde.record_id, kunde));
        setKundenMap(map);
      })
      .catch(setError)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const offeneRechnungen = rechnungen.filter(
    r => r.fields.status?.key === 'versendet' || r.fields.status?.key === 'ueberfaellig'
  );

  const filteredRechnungen =
    tabFilter === 'alle'
      ? offeneRechnungen
      : offeneRechnungen.filter(r => r.fields.status?.key === tabFilter);

  const selectedRechnung = rechnungen.find(r => r.record_id === selectedRechnungId) ?? null;

  const selectedKundeId = selectedRechnung ? extractRecordId(selectedRechnung.fields.kunde) : null;
  const selectedKunde = selectedKundeId ? kundenMap.get(selectedKundeId) : undefined;

  const getKundeName = (rechnung: Rechnungen) => {
    const kundeId = extractRecordId(rechnung.fields.kunde);
    const kunde = kundeId ? kundenMap.get(kundeId) : undefined;
    return (
      [kunde?.fields.vorname, kunde?.fields.nachname].filter(Boolean).join(' ') ||
      kunde?.fields.firma ||
      '—'
    );
  };

  const selectedKundeName =
    [selectedKunde?.fields.vorname, selectedKunde?.fields.nachname].filter(Boolean).join(' ') ||
    selectedKunde?.fields.firma ||
    '—';

  const weitereOffeneRechnungen = offeneRechnungen.filter(
    r =>
      r.record_id !== selectedRechnungId &&
      selectedKundeId &&
      extractRecordId(r.fields.kunde) === selectedKundeId
  );

  const handleBezahlen = async () => {
    if (!selectedRechnungId) return;
    setSaving(true);
    try {
      await LivingAppsService.updateRechnungenEntry(selectedRechnungId, { status: 'bezahlt' });
      await new Promise<void>(resolve => {
        Promise.all([LivingAppsService.getRechnungen(), LivingAppsService.getKunden()])
          .then(([r, k]) => {
            setRechnungen(r);
            setKunden(k);
            const map = new Map<string, Kunden>();
            k.forEach(kunde => map.set(kunde.record_id, kunde));
            setKundenMap(map);
            resolve();
          });
      });
      setCurrentStep(3);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Speichern'));
    } finally {
      setSaving(false);
    }
  };

  const versendetCount = offeneRechnungen.filter(r => r.fields.status?.key === 'versendet').length;
  const ueberfaelligCount = offeneRechnungen.filter(r => r.fields.status?.key === 'ueberfaellig').length;

  const tabs: { key: TabFilter; label: string; count: number }[] = [
    { key: 'alle', label: 'Alle', count: offeneRechnungen.length },
    { key: 'versendet', label: 'Versendet', count: versendetCount },
    { key: 'ueberfaellig', label: 'Überfällig', count: ueberfaelligCount },
  ];

  return (
    <IntentWizardShell
      title="Zahlungseingang verbuchen"
      subtitle="Offene Rechnungen als bezahlt markieren"
      steps={[
        { label: 'Rechnung wählen' },
        { label: 'Zahlung bestätigen' },
        { label: 'Zusammenfassung' },
      ]}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* Step 1: Rechnung wählen */}
      {currentStep === 1 && (
        <div className="space-y-4">
          {offeneRechnungen.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
              <div className="w-14 h-14 rounded-2xl bg-green-100 flex items-center justify-center">
                <IconCircleCheck size={28} className="text-green-600" stroke={2} />
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-1">Alle Rechnungen sind bezahlt 🎉</h3>
                <p className="text-sm text-muted-foreground">Es gibt aktuell keine offenen Rechnungen.</p>
              </div>
              <a href="#/rechnungen">
                <Button variant="outline" size="sm">Zur Rechnungsübersicht</Button>
              </a>
            </div>
          ) : (
            <>
              {/* Filter Tabs */}
              <div className="flex gap-2 flex-wrap">
                {tabs.map(tab => (
                  <button
                    key={tab.key}
                    onClick={() => setTabFilter(tab.key)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                      tabFilter === tab.key
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground'
                    }`}
                  >
                    {tab.label}
                    <span
                      className={`text-xs px-1.5 py-0.5 rounded-full font-semibold ${
                        tabFilter === tab.key
                          ? 'bg-primary-foreground/20 text-primary-foreground'
                          : 'bg-background text-muted-foreground'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>

              <EntitySelectStep
                items={filteredRechnungen.map(r => ({
                  id: r.record_id,
                  title: r.fields.rechnungsnummer || 'Keine Nummer',
                  subtitle: getKundeName(r),
                  status:
                    r.fields.status?.key === 'ueberfaellig'
                      ? { key: 'ueberfaellig', label: 'Überfällig' }
                      : { key: 'versendet', label: 'Versendet' },
                  icon: <IconReceipt size={20} className="text-primary" stroke={1.5} />,
                  stats: r.fields.faelligkeitsdatum
                    ? [{ label: 'Fällig am', value: formatDate(r.fields.faelligkeitsdatum) }]
                    : undefined,
                }))}
                onSelect={(id) => {
                  setSelectedRechnungId(id);
                  setCurrentStep(2);
                }}
                searchPlaceholder="Rechnungsnummer oder Kunde suchen..."
                emptyText="Keine Rechnungen für diesen Filter gefunden."
                emptyIcon={<IconReceipt size={32} />}
              />
            </>
          )}
        </div>
      )}

      {/* Step 2: Zahlung bestätigen */}
      {currentStep === 2 && selectedRechnung && (
        <div className="space-y-4">
          {/* Invoice detail card */}
          <div className="border border-border border-l-4 border-l-primary rounded-xl bg-card p-5 space-y-4 overflow-hidden">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Rechnungsnummer</p>
                <p className="font-semibold text-lg truncate">
                  {selectedRechnung.fields.rechnungsnummer || 'Keine Nummer'}
                </p>
              </div>
              <StatusBadge
                statusKey={selectedRechnung.fields.status?.key ?? 'entwurf'}
                label={selectedRechnung.fields.status?.label ?? ''}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Rechnungsdatum</p>
                <p className="text-sm font-medium">
                  {formatDate(selectedRechnung.fields.rechnungsdatum)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Fälligkeitsdatum</p>
                <p
                  className={`text-sm font-medium ${
                    selectedRechnung.fields.status?.key === 'ueberfaellig'
                      ? 'text-red-600 font-semibold'
                      : ''
                  }`}
                >
                  {formatDate(selectedRechnung.fields.faelligkeitsdatum)}
                  {selectedRechnung.fields.status?.key === 'ueberfaellig' && (
                    <span className="ml-1 text-xs text-red-500">(überfällig)</span>
                  )}
                </p>
              </div>
            </div>

            {selectedKunde && (
              <div className="pt-3 border-t border-border">
                <p className="text-xs text-muted-foreground mb-2">Kunde</p>
                <div className="space-y-1">
                  <p className="text-sm font-medium">{selectedKundeName}</p>
                  {selectedKunde.fields.firma && (
                    <p className="text-xs text-muted-foreground">{selectedKunde.fields.firma}</p>
                  )}
                  {selectedKunde.fields.email && (
                    <p className="text-xs text-muted-foreground">{selectedKunde.fields.email}</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-3">
            <Button
              size="lg"
              className="w-full bg-green-600 hover:bg-green-700 text-white gap-2"
              onClick={handleBezahlen}
              disabled={saving}
            >
              <IconCircleCheck size={20} stroke={2} />
              {saving ? 'Wird gespeichert...' : 'Zahlung eingegangen — Als bezahlt markieren'}
            </Button>

            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={() => setCurrentStep(1)}
              disabled={saving}
            >
              <IconArrowLeft size={16} stroke={2} />
              Zurück zur Auswahl
            </Button>
          </div>
        </div>
      )}

      {/* Step 3: Zusammenfassung */}
      {currentStep === 3 && (
        <div className="space-y-5">
          {/* Success card */}
          <div className="flex flex-col items-center text-center py-8 px-4 rounded-2xl bg-green-50 border border-green-200 gap-3">
            <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center">
              <IconCircleCheck size={32} className="text-green-600" stroke={2} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-green-800 mb-1">Zahlung erfasst!</h2>
              <p className="text-sm text-green-700">
                Rechnung{' '}
                <span className="font-semibold">
                  {selectedRechnung?.fields.rechnungsnummer || 'Keine Nummer'}
                </span>{' '}
                von{' '}
                <span className="font-semibold">{selectedKundeName}</span> wurde als bezahlt markiert.
              </p>
            </div>
          </div>

          {/* Further open invoices for same customer */}
          {weitereOffeneRechnungen.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-foreground">
                Weitere offene Rechnungen dieses Kunden:
              </h3>
              <div className="space-y-2">
                {weitereOffeneRechnungen.map(r => (
                  <div
                    key={r.record_id}
                    className="flex items-center justify-between gap-3 p-4 rounded-xl border bg-card overflow-hidden"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-0.5">
                        <span className="font-medium text-sm truncate">
                          {r.fields.rechnungsnummer || 'Keine Nummer'}
                        </span>
                        <StatusBadge
                          statusKey={r.fields.status?.key ?? 'entwurf'}
                          label={r.fields.status?.label ?? ''}
                        />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Fällig: {formatDate(r.fields.faelligkeitsdatum)}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                      onClick={() => {
                        setSelectedRechnungId(r.record_id);
                        setCurrentStep(2);
                      }}
                    >
                      Jetzt bearbeiten
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bottom actions */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                setCurrentStep(1);
                setSelectedRechnungId(null);
                setTabFilter('alle');
              }}
            >
              Weitere Rechnung verbuchen
            </Button>
            <a href="#/" className="flex-1">
              <Button className="w-full">Zur Übersicht</Button>
            </a>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
