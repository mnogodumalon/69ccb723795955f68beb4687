import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import KundenPage from '@/pages/KundenPage';
import RechnungenPage from '@/pages/RechnungenPage';

const RechnungErstellenPage = lazy(() => import('@/pages/intents/RechnungErstellenPage'));
const ZahlungseingangPage = lazy(() => import('@/pages/intents/ZahlungseingangPage'));

export default function App() {
  return (
    <HashRouter>
      <ActionsProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<DashboardOverview />} />
            <Route path="kunden" element={<KundenPage />} />
            <Route path="rechnungen" element={<RechnungenPage />} />
            <Route path="admin" element={<AdminPage />} />
            <Route path="intents/rechnung-erstellen" element={<Suspense><RechnungErstellenPage /></Suspense>} />
            <Route path="intents/zahlungseingang" element={<Suspense><ZahlungseingangPage /></Suspense>} />
          </Route>
        </Routes>
      </ActionsProvider>
    </HashRouter>
  );
}
