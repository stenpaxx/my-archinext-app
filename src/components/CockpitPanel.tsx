import { useMemo } from 'react';
import { RefreshCw, CheckCircle2, AlertTriangle, Layers } from 'lucide-react';
import {
  useStore,
  useAttiva,
  EMPTY_VOCI,
  EMPTY_VANI,
} from '@/lib/store';
import { normalizzaVoceComputo, normalizzaVano } from '@/lib/normalizers';
import { calcolaRiepilogoEconomico, formattaEuro } from '@/lib/economia';

export function CockpitPanel() {
  const commessaAttiva = useAttiva();
  const commessaId = commessaAttiva?.id ?? '';

  const vociStore = useStore((s) =>
    commessaId ? (s.voci[commessaId] ?? EMPTY_VOCI) : EMPTY_VOCI
  );
  const vaniStore = useStore((s) =>
    commessaId ? (s.vani[commessaId] ?? EMPTY_VANI) : EMPTY_VANI
  );
  const syncStatus = useStore((s) => s.syncStatus);
  const lastSyncError = useStore((s) => s.lastSyncError);
  const lastSyncAt = useStore((s) => s.lastSyncAt);
  const sincronizzaCommessa = useStore((s) => s.sincronizzaCommessa);

  const vociEffettive = useMemo(() => {
    if (vociStore.length > 0) {
      return vociStore.map((v) => normalizzaVoceComputo({ ...v, commessaId }));
    }
    if (
      Array.isArray(commessaAttiva?.vociComputo) &&
      commessaAttiva.vociComputo.length > 0
    ) {
      return commessaAttiva.vociComputo.map((v) =>
        normalizzaVoceComputo({ ...v, commessaId })
      );
    }
    return EMPTY_VOCI;
  }, [vociStore, commessaAttiva?.vociComputo, commessaId]);

  const vaniEffettivi = useMemo(() => {
    if (vaniStore.length > 0) {
      return vaniStore.map((vn) => normalizzaVano({ ...vn, commessaId }));
    }
    if (Array.isArray(commessaAttiva?.vani) && commessaAttiva.vani.length > 0) {
      return commessaAttiva.vani.map((vn) =>
        normalizzaVano({ ...vn, commessaId })
      );
    }
    return EMPTY_VANI;
  }, [vaniStore, commessaAttiva?.vani, commessaId]);

  const riepilogo = useMemo(
    () => calcolaRiepilogoEconomico(vociEffettive, vaniEffettivi),
    [vociEffettive, vaniEffettivi]
  );

  if (!commessaAttiva) {
    return (
      <aside className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
        Nessuna commessa attiva.
      </aside>
    );
  }

  return (
    <aside className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-slate-700" />
          <h3 className="text-sm font-semibold text-slate-900">Riepilogo Commessa</h3>
        </div>

        <button
          type="button"
          onClick={() => sincronizzaCommessa(commessaAttiva.id)}
          disabled={syncStatus === 'syncing'}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
          />
          Sync
        </button>
      </div>

      <div className="space-y-2 text-xs">
        <div className="flex justify-between text-slate-600">
          <span>Vani censiti</span>
          <span className="font-medium text-slate-900">{riepilogo.numeroVani}</span>
        </div>
        <div className="flex justify-between text-slate-600">
          <span>Superficie totale</span>
          <span className="font-medium text-slate-900">
            {riepilogo.superficieTotaleMq.toLocaleString('it-IT')} m²
          </span>
        </div>
        <div className="flex justify-between text-slate-600">
          <span>Voci di computo</span>
          <span className="font-medium text-slate-900">{riepilogo.numeroVoci}</span>
        </div>
        <div className="flex justify-between text-slate-600">
          <span>Lavori</span>
          <span className="font-medium text-slate-900">
            {formattaEuro(riepilogo.totaleLavori)}
          </span>
        </div>
        <div className="flex justify-between text-slate-600">
          <span>Oneri sicurezza</span>
          <span className="font-medium text-slate-900">
            {formattaEuro(riepilogo.totaleSicurezza)}
          </span>
        </div>
        <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-semibold text-slate-900">
          <span>
            {riepilogo.stimatoParametrico ? 'Totale stimato' : 'Totale computo'}
          </span>
          <span>{formattaEuro(riepilogo.totaleComplessivo)}</span>
        </div>
      </div>

      <div className="rounded-lg bg-slate-50 p-2.5 text-xs">
        {syncStatus === 'error' ? (
          <div className="flex items-start gap-1.5 text-red-700">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{lastSyncError ?? 'Errore di sincronizzazione'}</span>
          </div>
        ) : (
          <div className="flex items-center justify-between text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Stato sync: <strong>{syncStatus}</strong>
            </span>
            {lastSyncAt && (
              <span className="text-[11px] text-slate-400">
                {new Date(lastSyncAt).toLocaleTimeString('it-IT', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

export default CockpitPanel;