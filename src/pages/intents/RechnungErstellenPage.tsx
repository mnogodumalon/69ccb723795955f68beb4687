import { useState, useEffect } from 'react';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { KundenDialog } from '@/components/dialogs/KundenDialog';
import { RechnungenDialog } from '@/components/dialogs/RechnungenDialog';
import type { Kunden, Rechnungen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl, extractRecordId } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { Button } from '@/components/ui/button';
import {
  IconCheck,
  IconArrowLeft,
  IconReceipt,
  IconUser,
  IconSend,
  IconPlus,
  IconRefresh,
} from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Kunden wählen' },
  { label: 'Rechnung anlegen' },
  { label: 'Versenden' },
];

interface CreatedInvoiceInfo {
  rechnungsnummer?: string;
  rechnungsdatum?: string;
  faelligkeitsdatum?: string;
  recordId?: string;
}

export default function RechnungErstellenPage() {
  const [currentStep, setCurrentStep] = useState(1);
  const [kunden, setKunden] = useState<Kunden[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [selectedKunde, setSelectedKunde] = useState<Kunden | null>(null);
  const [kundenDialogOpen, setKundenDialogOpen] = useState(false);
  const [rechnungDialogOpen, setRechnungDialogOpen] = useState(false);
  const [createdInvoice, setCreatedInvoice] = useState<CreatedInvoiceInfo | null>(null);
  const [markingSent, setMarkingSent] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);

  async function fetchKunden() {
    try {
      const data = await LivingAppsService.getKunden();
      setKunden(data);
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
    }
  }

  useEffect(() => {
    async function init() {
      setLoading(true);
      try {
        const data = await LivingAppsService.getKunden();
        setKunden(data);
      } catch (e) {
        setError(e instanceof Error ? e : new Error(String(e)));
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  function handleSelectKunde(id: string) {
    const found = kunden.find(k => k.record_id === id);
    if (found) {
      setSelectedKunde(found);
      setCurrentStep(2);
    }
  }

  async function handleKundeCreate(fields: Kunden['fields']) {
    const result = await LivingAppsService.createKundenEntry(fields);
    await fetchKunden();
    // Try to find the newly created record by record_id from response
    const newId: string | undefined =
      result && typeof result === 'object' && 'record_id' in result
        ? String((result as Record<string, unknown>).record_id)
        : undefined;
    if (newId) {
      const refreshed = await LivingAppsService.getKunden();
      setKunden(refreshed);
      const newKunde = refreshed.find(k => k.record_id === newId);
      if (newKunde) {
        setSelectedKunde(newKunde);
        setCurrentStep(2);
      }
    } else {
      // Fallback: pick the last-created customer matching the fields
      const refreshed = await LivingAppsService.getKunden();
      setKunden(refreshed);
    }
  }

  async function handleRechnungCreate(fields: Rechnungen['fields']) {
    await LivingAppsService.createRechnungenEntry(fields);
    // Fetch all rechnungen and find the newest one for this customer
    const allRechnungen = await LivingAppsService.getRechnungen();
    const kundeUrl = selectedKunde
      ? createRecordUrl(APP_IDS.KUNDEN, selectedKunde.record_id)
      : undefined;
    // Find matching invoice: same kunde URL and rechnungsnummer if provided
    let match: Rechnungen | undefined;
    if (fields.rechnungsnummer) {
      match = allRechnungen.find(
        r =>
          r.fields.rechnungsnummer === fields.rechnungsnummer &&
          (kundeUrl ? extractRecordId(r.fields.kunde) === selectedKunde?.record_id : true)
      );
    }
    if (!match && kundeUrl) {
      // Fall back to newest for this customer
      const forKunde = allRechnungen.filter(
        r => extractRecordId(r.fields.kunde) === selectedKunde?.record_id
      );
      match = forKunde.sort((a, b) => b.createdat.localeCompare(a.createdat))[0];
    }
    setCreatedInvoice({
      rechnungsnummer: fields.rechnungsnummer,
      rechnungsdatum: fields.rechnungsdatum,
      faelligkeitsdatum: fields.faelligkeitsdatum,
      recordId: match?.record_id,
    });
    setCurrentStep(3);
  }

  async function handleMarkSent() {
    if (!createdInvoice?.recordId) {
      setSentSuccess(true);
      return;
    }
    setMarkingSent(true);
    try {
      await LivingAppsService.updateRechnungenEntry(createdInvoice.recordId, {
        status: 'versendet',
      });
      setSentSuccess(true);
    } catch (e) {
      alert(e instanceof Error ? e.message : String(e));
    } finally {
      setMarkingSent(false);
    }
  }

  function handleReset() {
    setCurrentStep(1);
    setSelectedKunde(null);
    setCreatedInvoice(null);
    setSentSuccess(false);
  }

  const kundeName = selectedKunde
    ? [selectedKunde.fields.vorname, selectedKunde.fields.nachname]
        .filter(Boolean)
        .join(' ') ||
      selectedKunde.fields.firma ||
      '—'
    : '—';

  return (
    <IntentWizardShell
      title="Rechnung erstellen"
      subtitle="Kunden auswählen, Rechnung anlegen und versenden"
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={() => {
        setError(null);
        setLoading(true);
        LivingAppsService.getKunden()
          .then(data => { setKunden(data); setLoading(false); })
          .catch(e => { setError(e instanceof Error ? e : new Error(String(e))); setLoading(false); });
      }}
    >
      {/* ── Step 1: Kunden wählen ── */}
      {currentStep === 1 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <IconUser size={16} className="text-primary" />
            </div>
            <div>
              <h2 className="font-semibold text-base">Kunden wählen</h2>
              <p className="text-xs text-muted-foreground">Wähle einen bestehenden Kunden oder lege einen neuen an.</p>
            </div>
          </div>

          <EntitySelectStep
            items={kunden.map(k => ({
              id: k.record_id,
              title:
                [k.fields.vorname, k.fields.nachname].filter(Boolean).join(' ') ||
                k.fields.firma ||
                '—',
              subtitle: k.fields.firma || k.fields.email || '',
            }))}
            onSelect={handleSelectKunde}
            searchPlaceholder="Kunden suchen..."
            emptyIcon={<IconUser size={32} />}
            emptyText="Noch keine Kunden vorhanden."
            createLabel="Neuen Kunden anlegen"
            onCreateNew={() => setKundenDialogOpen(true)}
            createDialog={
              <KundenDialog
                open={kundenDialogOpen}
                onClose={() => setKundenDialogOpen(false)}
                onSubmit={handleKundeCreate}
                defaultValues={undefined}
                enablePhotoScan={AI_PHOTO_SCAN['Kunden']}
                enablePhotoLocation={AI_PHOTO_LOCATION['Kunden']}
              />
            }
          />
        </div>
      )}

      {/* ── Step 2: Rechnung anlegen ── */}
      {currentStep === 2 && selectedKunde && (
        <div className="space-y-5">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <IconReceipt size={16} className="text-primary" />
            </div>
            <div>
              <h2 className="font-semibold text-base">Rechnung anlegen</h2>
              <p className="text-xs text-muted-foreground">Erstelle eine neue Rechnung für den gewählten Kunden.</p>
            </div>
          </div>

          {/* Kunden-Zusammenfassung */}
          <div className="rounded-xl border border-l-4 border-l-primary bg-card overflow-hidden">
            <div className="p-4 space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Ausgewählter Kunde</p>
              <p className="font-semibold text-base truncate">{kundeName}</p>
              {selectedKunde.fields.firma && (
                <p className="text-sm text-muted-foreground truncate">{selectedKunde.fields.firma}</p>
              )}
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                {selectedKunde.fields.email && (
                  <span className="truncate min-w-0">{selectedKunde.fields.email}</span>
                )}
                {selectedKunde.fields.telefon && (
                  <span className="shrink-0">{selectedKunde.fields.telefon}</span>
                )}
              </div>
              {(selectedKunde.fields.strasse || selectedKunde.fields.ort) && (
                <p className="text-sm text-muted-foreground">
                  {[
                    selectedKunde.fields.strasse,
                    selectedKunde.fields.hausnummer,
                    selectedKunde.fields.plz,
                    selectedKunde.fields.ort,
                  ]
                    .filter(Boolean)
                    .join(' ')}
                </p>
              )}
            </div>
          </div>

          {/* Aktion */}
          <div className="flex flex-col gap-3">
            <Button
              className="w-full h-12 text-base font-medium gap-2"
              onClick={() => setRechnungDialogOpen(true)}
            >
              <IconPlus size={18} stroke={2} />
              Rechnung erstellen
            </Button>

            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={() => setCurrentStep(1)}
            >
              <IconArrowLeft size={16} stroke={2} />
              Anderen Kunden wählen
            </Button>
          </div>

          <RechnungenDialog
            open={rechnungDialogOpen}
            onClose={() => setRechnungDialogOpen(false)}
            onSubmit={handleRechnungCreate}
            defaultValues={{
              kunde: createRecordUrl(APP_IDS.KUNDEN, selectedKunde.record_id),
            }}
            kundenList={kunden}
            enablePhotoScan={AI_PHOTO_SCAN['Rechnungen']}
            enablePhotoLocation={AI_PHOTO_LOCATION['Rechnungen']}
          />
        </div>
      )}

      {/* ── Step 3: Versenden ── */}
      {currentStep === 3 && (
        <div className="space-y-5">
          {sentSuccess ? (
            /* Erfolgszustand */
            <div className="flex flex-col items-center justify-center py-12 gap-4 text-center">
              <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <IconCheck size={32} stroke={2.5} className="text-green-600 dark:text-green-400" />
              </div>
              <div>
                <h3 className="font-semibold text-lg">Rechnung wurde versendet!</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {createdInvoice?.rechnungsnummer
                    ? `Rechnung ${createdInvoice.rechnungsnummer} wurde als versendet markiert.`
                    : 'Die Rechnung wurde erfolgreich als versendet markiert.'}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 w-full max-w-sm">
                <Button className="flex-1 gap-2" onClick={handleReset}>
                  <IconRefresh size={16} stroke={2} />
                  Neue Rechnung erstellen
                </Button>
                <Button variant="outline" className="flex-1" asChild>
                  <a href="#/">Zur Übersicht</a>
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 mb-1">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <IconSend size={16} className="text-primary" />
                </div>
                <div>
                  <h2 className="font-semibold text-base">Rechnung versenden</h2>
                  <p className="text-xs text-muted-foreground">Markiere die Rechnung als versendet.</p>
                </div>
              </div>

              {/* Rechnungs-Zusammenfassung */}
              <div className="rounded-xl border border-l-4 border-l-primary bg-card overflow-hidden">
                <div className="p-4 space-y-3">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Erstellte Rechnung</p>
                  {createdInvoice?.rechnungsnummer && (
                    <div>
                      <p className="text-xs text-muted-foreground">Rechnungsnummer</p>
                      <p className="font-semibold truncate">{createdInvoice.rechnungsnummer}</p>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground">Rechnungsdatum</p>
                      <p className="font-medium text-sm">{formatDate(createdInvoice?.rechnungsdatum)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Fälligkeitsdatum</p>
                      <p className="font-medium text-sm">{formatDate(createdInvoice?.faelligkeitsdatum)}</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Kunde</p>
                    <p className="font-medium text-sm truncate">{kundeName}</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <Button
                  className="w-full h-12 text-base font-medium gap-2"
                  onClick={handleMarkSent}
                  disabled={markingSent}
                >
                  <IconSend size={18} stroke={2} />
                  {markingSent ? 'Wird gespeichert...' : 'Als versendet markieren'}
                </Button>

                <div className="flex flex-col sm:flex-row gap-2">
                  <Button
                    variant="outline"
                    className="flex-1 gap-2"
                    onClick={() => setCurrentStep(2)}
                    disabled={markingSent}
                  >
                    <IconArrowLeft size={16} stroke={2} />
                    Zurück
                  </Button>
                  <Button variant="outline" className="flex-1" asChild>
                    <a href="#/rechnungen">Zur Rechnungsliste</a>
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </IntentWizardShell>
  );
}
