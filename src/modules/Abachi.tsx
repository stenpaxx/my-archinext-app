import { LayoutGrid, Plus, Trash2 } from 'lucide-react';
import { useStore, useAttiva, EMPTY_VANI } from '@/lib/store';
import { DESTINAZIONI_VANO } from '@/lib/types';

const toNum = (val: unknown) => {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = parseFloat(val.replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

export function Abachi() {
  const attivaHook = (useAttiva?.() ?? {}) as { commessa?: any; commessaAttiva?: any };
  const commessa = attivaHook.commessa ?? attivaHook.commessaAttiva ?? null;

  const vani = useStore((s: any) =>
    commessa ? (Array.isArray(s?.vani?.[commessa.id]) ? s.vani[commessa.id] : EMPTY_VANI) : EMPTY_VANI
  );
  const storeAggiungiVano = useStore((s: any) => s?.aggiungiVano);
  const storeAggiornaVano = useStore((s: any) => s?.aggiornaVano);
  const storeEliminaVano = useStore((s: any) => s?.eliminaVano);

  if (!commessa) {
    return <div className="p-10 text-zinc-600">Nessuna commessa attiva.</div>;
  }

  const codiceCommessa = commessa.codice ?? commessa.codiceCommessa ?? '';

  const aggiungiVano = (commessaId: string) => {
    if (typeof storeAggiungiVano === 'function') {
      storeAggiungiVano(commessaId);
      return;
    }
    const nuovoVano = {
      id: `vano-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nome: `Vano ${(vani?.length ?? 0) + 1}`,
      destinazione: DESTINAZIONI_VANO[0] ?? 'Locale residenziale',
      superficie: 0,
      altezzaMedia: 2.7,
      altezza: 2.7,
      superfFinestrata: 0,
      vmc: false,
    };
    useStore.setState((prev: any) => ({
      ...prev,
      vani: {
        ...(prev?.vani ?? {}),
        [commessaId]: [
          ...(Array.isArray(prev?.vani?.[commessaId]) ? prev.vani[commessaId] : []),
          nuovoVano,
        ],
      },
    }));
  };

  const aggiornaVano = (commessaId: string, vanoId: string, patch: Record<string, unknown>) => {
    if (typeof storeAggiornaVano === 'function') {
      storeAggiornaVano(commessaId, vanoId, patch);
      return;
    }
    const patchAllineato =
      'altezzaMedia' in patch && !('altezza' in patch)
        ? { ...patch, altezza: patch.altezzaMedia }
        : 'altezza' in patch && !('altezzaMedia' in patch)
          ? { ...patch, altezzaMedia: patch.altezza }
          : patch;

    useStore.setState((prev: any) => ({
      ...prev,
      vani: {
        ...(prev?.vani ?? {}),
        [commessaId]: (Array.isArray(prev?.vani?.[commessaId]) ? prev.vani[commessaId] : []).map(
          (item: any) => (item?.id === vanoId ? { ...item, ...patchAllineato } : item)
        ),
      },
    }));
  };

  const eliminaVano = (commessaId: string, vanoId: string) => {
    if (typeof storeEliminaVano === 'function') {
      storeEliminaVano(commessaId, vanoId);
      return;
    }
    useStore.setState((prev: any) => ({
      ...prev,
      vani: {
        ...(prev?.vani ?? {}),
        [commessaId]: (Array.isArray(prev?.vani?.[commessaId]) ? prev.vani[commessaId] : []).filter(
          (item: any) => item?.id !== vanoId
        ),
      },
    }));
  };

  const mqTotali = vani.reduce((acc: number, v: any) => acc + toNum(v?.superficie), 0);

  return (
    <div className="space-y-4">
      <header className="bg-white rounded-xl border border-zinc-300 p-4 sm:p-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-500">
            <LayoutGrid size={14} className="text-zinc-800" />
            <span>STEP 3 · SCHEDATURA VANI, INFISSI &amp; SUPERFICI</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950 mt-1">
            3. Abachi Vani &amp; Infissi
          </h1>
          <p className="text-xs sm:text-sm text-zinc-700 mt-0.5">
            Schedatura vani, infissi e superfici di progetto · Commessa{' '}
            <strong className="text-zinc-950">{codiceCommessa}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={() => aggiungiVano(commessa.id)}
          title="Aggiungi un nuovo vano all'abaco della commessa"
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors"
        >
          <Plus size={14} />
          <span>Aggiungi vano</span>
        </button>
      </header>

      <section className="rounded-xl bg-white border border-zinc-300 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-zinc-200 pb-2.5">
          <div className="flex items-center gap-2">
            <LayoutGrid size={15} className="text-zinc-800" />
            <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-900">
              Riepilogo Vani Censiti ({vani.length}) · {mqTotali.toFixed(2)} m²
            </h2>
          </div>
        </div>

        {vani.length === 0 ? (
          <p className="text-xs text-zinc-600 py-2">
            Nessun vano censito per questa commessa. Clicca su &ldquo;Aggiungi vano&rdquo; oppure
            inseriscili da 2. Audit &amp; RAI.
          </p>
        ) : (
          <div className="divide-y divide-zinc-200 text-xs">
            {vani.map((v: any, idx: number) => (
              <div
                key={v?.id ?? idx}
                className="py-3 grid grid-cols-1 md:grid-cols-12 items-center gap-2.5"
              >
                <div className="md:col-span-3">
                  <input
                    type="text"
                    value={v?.nome ?? ''}
                    placeholder={`Vano ${idx + 1}`}
                    onChange={(e) => aggiornaVano(commessa.id, v.id, { nome: e.target.value })}
                    className="w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 text-zinc-950 font-medium focus:outline-none focus:border-zinc-950"
                  />
                </div>

                <div className="md:col-span-3">
                  <select
                    value={v?.destinazione ?? DESTINAZIONI_VANO[0]}
                    onChange={(e) =>
                      aggiornaVano(commessa.id, v.id, { destinazione: e.target.value })
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-zinc-900 focus:outline-none focus:border-zinc-950"
                  >
                    {DESTINAZIONI_VANO.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-5 grid grid-cols-3 gap-2 font-mono tabular-nums">
                  <label className="text-[11px] text-zinc-600">
                    Sup. (m²)
                    <input
                      type="number"
                      min={0}
                      step={0.01}
                      value={toNum(v?.superficie)}
                      onChange={(e) =>
                        aggiornaVano(commessa.id, v.id, { superficie: toNum(e.target.value) })
                      }
                      className="mt-0.5 w-full rounded border border-zinc-300 px-2 py-1 text-xs text-zinc-950 focus:outline-none focus:border-zinc-950"
                    />
                  </label>
                  <label className="text-[11px] text-zinc-600">
                    H media (m)
                    <input
                      type="number"
                      min={0}
                      step={0.01}
                      value={toNum(v?.altezzaMedia ?? v?.altezza) || 2.7}
                      onChange={(e) =>
                        aggiornaVano(commessa.id, v.id, {
                          altezzaMedia: toNum(e.target.value),
                          altezza: toNum(e.target.value),
                        })
                      }
                      className="mt-0.5 w-full rounded border border-zinc-300 px-2 py-1 text-xs text-zinc-950 focus:outline-none focus:border-zinc-950"
                    />
                  </label>
                  <label className="text-[11px] text-zinc-600">
                    Fin. (m²)
                    <input
                      type="number"
                      min={0}
                      step={0.01}
                      value={toNum(v?.superfFinestrata)}
                      onChange={(e) =>
                        aggiornaVano(commessa.id, v.id, {
                          superfFinestrata: toNum(e.target.value),
                        })
                      }
                      className="mt-0.5 w-full rounded border border-zinc-300 px-2 py-1 text-xs text-zinc-950 focus:outline-none focus:border-zinc-950"
                    />
                  </label>
                </div>

                <div className="md:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => eliminaVano(commessa.id, v.id)}
                    className="text-zinc-400 hover:text-red-600 p-1.5 transition-colors"
                    title="Elimina questo vano dall'abaco"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}