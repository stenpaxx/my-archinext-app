import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Calculator } from 'lucide-react';
import {
  useStore,
  useAttiva,
  EMPTY_VOCI,
  EMPTY_VANI,
} from '@/lib/store';
import {
  normalizzaVoceComputo,
  toNumberSafe,
  type VoceComputo,
} from '@/lib/normalizers';
import { calcolaRiepilogoEconomico, formattaEuro } from '@/lib/economia';

export default function Computo() {
  const commessaAttiva = useAttiva();
  const commessaId = commessaAttiva?.id ?? '';

  const vociStore = useStore((s) =>
    commessaId ? (s.voci[commessaId] ?? EMPTY_VOCI) : EMPTY_VOCI
  );
  const vaniStore = useStore((s) =>
    commessaId ? (s.vani[commessaId] ?? EMPTY_VANI) : EMPTY_VANI
  );
  const aggiungiOrAggiornaVoce = useStore((s) => s.aggiungiOrAggiornaVoce);
  const rimuoviVoce = useStore((s) => s.rimuoviVoce);

  const vociEffettive: VoceComputo[] = useMemo(() => {
    if (vociStore.length > 0) return vociStore;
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
    if (vaniStore.length > 0) return vaniStore;
    if (Array.isArray(commessaAttiva?.vani) && commessaAttiva.vani.length > 0) {
      return commessaAttiva.vani;
    }
    return EMPTY_VANI;
  }, [vaniStore, commessaAttiva?.vani]);

  const riepilogo = useMemo(
    () => calcolaRiepilogoEconomico(vociEffettive, vaniEffettivi),
    [vociEffettive, vaniEffettivi]
  );

  const [filtroWbs, setFiltroWbs] = useState<string>('TUTTE');
  const [codice, setCodice] = useState('');
  const [descrizione, setDescrizione] = useState('');
  const [unitaMisura, setUnitaMisura] = useState('mq');
  const [quantita, setQuantita] = useState('1');
  const [prezzoUnitario, setPrezzoUnitario] = useState('0');
  const [wbs, setWbs] = useState('OPERE EDILI');
  const [sicurezza, setSicurezza] = useState(false);

  const wbsDisponibili = useMemo(() => {
    const setWbs = new Set<string>(['TUTTE']);
    for (const v of vociEffettive) {
      setWbs.add(v.wbs && v.wbs.trim().length > 0 ? v.wbs.trim() : 'GENERALE');
    }
    return Array.from(setWbs);
  }, [vociEffettive]);

  const vociFiltrate = useMemo(() => {
    if (filtroWbs === 'TUTTE') return vociEffettive;
    return vociEffettive.filter(
      (v) => (v.wbs && v.wbs.trim().length > 0 ? v.wbs.trim() : 'GENERALE') === filtroWbs
    );
  }, [vociEffettive, filtroWbs]);

  if (!commessaAttiva) {
    return (
      <div className="p-6 rounded-xl border border-slate-200 bg-white text-slate-700">
        Seleziona o crea una commessa per gestire il computo metrico.
      </div>
    );
  }

  const handleAggiungiVoce = (e: React.FormEvent) => {
    e.preventDefault();
    const descPulita = descrizione.trim();
    if (!descPulita) return;

    const qNum = toNumberSafe(quantita, 0);
    const pNum = toNumberSafe(prezzoUnitario, 0);

    aggiungiOrAggiornaVoce(commessaAttiva.id, {
      codice: codice.trim() || `LAZ-${vociEffettive.length + 1}`,
      descrizione: descPulita,
      unitaMisura: unitaMisura.trim() || 'a corpo',
      quantita: qNum,
      prezzoUnitario: pNum,
      wbs: wbs.trim() || 'GENERALE',
      sicurezza,
    });

    setCodice('');
    setDescrizione('');
    setQuantita('1');
    setPrezzoUnitario('0');
    setSicurezza(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Calculator className="w-5 h-5 text-slate-700" />
          <h2 className="text-lg font-semibold text-slate-900">
            Computo Metrico — {commessaAttiva.titolo}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="filtro-wbs" className="text-xs font-medium text-slate-600">
            Filtro WBS:
          </label>
          <select
            id="filtro-wbs"
            value={filtroWbs}
            onChange={(e) => setFiltroWbs(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
          >
            {wbsDisponibili.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Totale Lavori</div>
          <div className="mt-1 text-lg font-semibold text-slate-900">
            {formattaEuro(riepilogo.totaleLavori)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Oneri Sicurezza</div>
          <div className="mt-1 text-lg font-semibold text-slate-900">
            {formattaEuro(riepilogo.totaleSicurezza)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">
            Totale {riepilogo.stimatoParametrico ? 'Stimato (Parametrico)' : 'Computo'}
          </div>
          <div className="mt-1 text-lg font-semibold text-slate-900">
            {formattaEuro(riepilogo.totaleComplessivo)}
          </div>
        </div>
      </div>

      <form
        onSubmit={handleAggiungiVoce}
        className="grid grid-cols-1 md:grid-cols-6 gap-3 rounded-xl border border-slate-200 bg-white p-4"
      >
        <input
          type="text"
          placeholder="Codice"
          value={codice}
          onChange={(e) => setCodice(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          placeholder="Descrizione voce *"
          value={descrizione}
          onChange={(e) => setDescrizione(e.target.value)}
          className="md:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          required
        />
        <input
          type="text"
          placeholder="U.M."
          value={unitaMisura}
          onChange={(e) => setUnitaMisura(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          placeholder="Quantità"
          value={quantita}
          onChange={(e) => setQuantita(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          placeholder="Prezzo unit. (€)"
          value={prezzoUnitario}
          onChange={(e) => setPrezzoUnitario(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          placeholder="WBS"
          value={wbs}
          onChange={(e) => setWbs(e.target.value)}
          className="md:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <label className="md:col-span-2 flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={sicurezza}
            onChange={(e) => setSicurezza(e.target.checked)}
            className="rounded border-slate-300"
          />
          Voce oneri sicurezza
        </label>
        <button
          type="submit"
          className="md:col-span-2 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          <Plus className="w-4 h-4" />
          Aggiungi voce
        </button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Codice</th>
              <th className="px-4 py-3">Descrizione</th>
              <th className="px-4 py-3">WBS</th>
              <th className="px-4 py-3">U.M.</th>
              <th className="px-4 py-3 text-right">Q.tà</th>
              <th className="px-4 py-3 text-right">Prezzo</th>
              <th className="px-4 py-3 text-right">Importo</th>
              <th className="px-4 py-3 text-center">Azioni</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {vociFiltrate.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                  Nessuna voce di computo presente per il filtro selezionato.
                </td>
              </tr>
            ) : (
              vociFiltrate.map((voce) => (
                <tr key={voce.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">
                    {voce.codice}
                  </td>
                  <td className="px-4 py-3 text-slate-900">
                    {voce.descrizione}
                    {voce.sicurezza && (
                      <span className="ml-2 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                        SICUREZZA
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {voce.wbs ?? 'GENERALE'}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{voce.unitaMisura}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {voce.quantita.toLocaleString('it-IT')}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formattaEuro(voce.prezzoUnitario)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums">
                    {formattaEuro(voce.importo)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => rimuoviVoce(commessaAttiva.id, voce.id)}
                      aria-label={`Elimina voce ${voce.descrizione}`}
                      className="inline-flex items-center justify-center rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}