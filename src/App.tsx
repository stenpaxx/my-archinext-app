import { useEffect, useState } from 'react';
import { Menu, Save, RotateCcw } from 'lucide-react';
import { Sidebar, type SectionId } from '@/components/Sidebar';
import { CockpitPanel } from '@/components/CockpitPanel';
import { useStore, useAttiva } from '@/lib/store';
import Computo from '@/modules/Computo';

export function App() {
  const [section, setSection] = useState<SectionId>('due-diligence');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const commesse = useStore((s) => s.commesse);
  const commessaAttivaId = useStore((s) => s.commessaAttivaId);
  const selezionaCommessa = useStore((s) => s.selezionaCommessa);
  const ripristinaCommesseLocali = useStore((s) => s.ripristinaCommesseLocali);
  const sincronizzaCommessa = useStore((s) => s.sincronizzaCommessa);
  const commessaAttiva = useAttiva();

  useEffect(() => {
    ripristinaCommesseLocali();
  }, [ripristinaCommesseLocali]);

  useEffect(() => {
    if (!commessaAttivaId && commesse.length > 0) {
      selezionaCommessa(commesse[0].id);
    }
  }, [commessaAttivaId, commesse, selezionaCommessa]);

  const handleSave = async () => {
    if (!commessaAttiva) return;
    await sincronizzaCommessa(commessaAttiva.id);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="min-h-screen flex bg-slate-100 text-slate-900">
      <Sidebar
        activeSection={section}
        onSelectSection={(next) => {
          setSection(next);
          setMobileMenuOpen(false);
        }}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Apri menu"
              className="lg:hidden inline-flex items-center justify-center rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-50"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="truncate text-sm font-medium text-slate-800">
              MY ARCHINEXT · {commessaAttiva ? commessaAttiva.titolo : 'Nessuna commessa attiva'}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {commesse.length === 0 && (
              <button
                type="button"
                onClick={() => ripristinaCommesseLocali()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Recupera dati locali
              </button>
            )}

            <button
              type="button"
              onClick={handleSave}
              disabled={!commessaAttiva}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {savedNotice ? 'Salvato' : 'Save'}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <section className="xl:col-span-8 space-y-4">
            {!commessaAttiva ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                Nessuna commessa attiva. Seleziona o crea una commessa dalla barra laterale.
              </div>
            ) : section === 'computo' ? (
              <Computo />
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-2">
                <h2 className="text-base font-semibold text-slate-900">
                  {commessaAttiva.titolo}
                </h2>
                <p className="text-sm text-slate-600">
                  Sezione attiva: <strong className="text-slate-900">{section}</strong>
                </p>
              </div>
            )}
          </section>

          <section className="xl:col-span-4">
            <CockpitPanel />
          </section>
        </main>
      </div>
    </div>
  );
}

export default App;