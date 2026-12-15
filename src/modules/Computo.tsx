import { useMemo, useState } from 'react';
import {
  Calculator,
  Plus,
  Sparkles,
  Download,
  Trash2,
  Search,
} from 'lucide-react';
import { useAttiva, useStore } from '@/lib/store';
import { normalizzaVoceComputo, type VoceComputo } from '@/lib/normalizers';

const VOCI_PREZZARIO_LAZIO: Array<{
  codice: string;
  categoria: string;
  descrizione: string;
  um: string;
  quantita: number;
  prezzoUnitario: number;
  sicurezza?: boolean;
}> = [
  {
    codice: 'RM23_A01.01.001',
    categoria: 'Demolizioni e Rimozioni',
    descrizione: 'Demolizione di tavolato o tramezzatura in laterizio forato fino a spessore 12 cm',
    um: 'mq',
    quantita: 10,
    prezzoUnitario: 18.5,
  },
  {
    codice: 'RM23_A01.02.004',
    categoria: 'Demolizioni e Rimozioni',
    descrizione: 'Rimozione di pavimentazione interna in ceramica, gres o marmetta con recupero',
    um: 'mq',
    quantita: 25,
    prezzoUnitario: 14.2,
  },
  {
    codice: 'RM23_B02.01.002',
    categoria: 'Opere Murarie',
    descrizione: 'Realizzazione di tramezza in blocchi di laterizio forato spessore 8 cm con malta',
    um: 'mq',
    quantita: 12,
    prezzoUnitario: 36.8,
  },
  {
    codice: 'RM23_C03.01.005',
    categoria: 'Pavimenti e Rivestimenti',
    descrizione: 'Fornitura e posa in opera di piastrelle in gres porcellanato per pavimenti interni',
    um: 'mq',
    quantita: 30,
    prezzoUnitario: 48.0,
  },
  {
    codice: 'RM23_D04.01.003',
    categoria: 'Opere di Finitura',
    descrizione: 'Tinteggiatura interna a due mani con idropittura traspirante su pareti e soffitti',
    um: 'mq',
    quantita: 85,
    prezzoUnitario: 11.4,
  },
  {
    codice: 'RM23_S01.01.001',
    categoria: 'Sicurezza Cantiere',
    descrizione: 'Apprestamento e mantenimento segnaletica, delimitazioni e protezioni di cantiere',
    um: 'a corpo',
    quantita: 1,
    prezzoUnitario: 450.0,
    sicurezza: true,
  },
];

const CATEGORIE_WBS = [
  'TUTTE',
  'Demolizioni e Rimozioni',
  'Opere Murarie',
  'Pavimenti e Rivestimenti',
  'Opere di Finitura',
  'Sicurezza Cantiere',
] as const;

const toNum = (val: unknown): number => {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string' && val.trim() !== '') {
    const cleaned = val
      .replace(/€/g, '')
      .replace(/\s+/g, '')
      .replace(/\.(?=\d{3}(?:,|$))/g, '')
      .replace(',', '.');
    const n = parseFloat(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
};

const formatEuro = (val: number): string =>
  `${(Number.isFinite(val) ? val : 0).toLocaleString('it-IT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;

export function Computo() {
  const attivaHook = (useAttiva?.() ?? {}) as { commessa?: any; commessaAttiva?: any };
  const commessa = attivaHook.commessa ?? attivaHook.commessaAttiva ?? null;

  const aggiungiVoceComputo = useStore((s: any) => s?.aggiungiVoceComputo);
  const aggiornaVoceComputo = useStore((s: any) => s?.aggiornaVoceComputo);
  const rimuoviVoceComputo = useStore((s: any) => s?.rimuoviVoceComputo);
  const aggiornaCommessa = useStore((s: any) => s?.aggiornaCommessa);

  const [ricerca, setRicerca] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState<string>('TUTTE');

  const [codiceInput, setCodiceInput] = useState('');
  const [categoriaInput, setCategoriaInput] = useState<string>('Demolizioni e Rimozioni');
  const [descrizioneInput, setDescrizioneInput] = useState('');
  const [umInput, setUmInput] = useState('mq');
  const [qtaInput, setQtaInput] = useState('1');
  const [puInput, setPuInput] = useState('0');
  const [sicurezzaInput, setSicurezzaInput] = useState(false);

  const vociNormalizzate: VoceComputo[] = useMemo(() => {
    const raw = Array.isArray(commessa?.vociComputo) ? commessa.vociComputo : [];
    return raw.map(normalizzaVoceComputo);
  }, [commessa?.vociComputo]);

  const vociFiltrate = useMemo(() => {
    const q = ricerca.trim().toLowerCase();
    return vociNormalizzate.filter((v) => {
      const cat = v.wbs || v.categoria || 'Opere Murarie';
      const matchCat = filtroCategoria === 'TUTTE' || cat === filtroCategoria;
      if (!matchCat) return false;
      if (!q) return true;
      const hay = `${v.codicePrezzario || v.codice || ''} ${cat} ${v.descrizione || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [vociNormalizzate, filtroCategoria, ricerca]);

  const catalogoFiltrato = useMemo(() => {
    const q = ricerca.trim().toLowerCase();
    if (!q) return VOCI_PREZZARIO_LAZIO;
    return VOCI_PREZZARIO_LAZIO.filter(
      (item) =>
        item.codice.toLowerCase().includes(q) ||
        item.categoria.toLowerCase().includes(q) ||
        item.descrizione.toLowerCase().includes(q)
    );
  }, [ricerca]);

  const totali = useMemo(() => {
    let lavori = 0;
    let sicurezza = 0;
    for (const v of vociNormalizzate) {
      const qta = toNum(v.quantita);
      const pu = toNum(v.prezzoUnitario);
      const importo = qta * pu;
      if (v.sicurezza) {
        sicurezza += importo;
      } else {
        lavori += importo;
      }
    }
    return {
      lavori,
      sicurezza,
      complessivo: lavori + sicurezza,
    };
  }, [vociNormalizzate]);

  if (!commessa) {
    return (
      <div className="rounded-xl bg-white border border-zinc-300 p-6 text-sm text-zinc-600">
        Nessuna commessa attiva selezionata.
      </div>
    );
  }

  const salvaListaVoci = (nuoveVoci: VoceComputo[]) => {
    if (typeof aggiornaCommessa === 'function') {
      aggiornaCommessa(commessa.id, { vociComputo: nuoveVoci });
    } else {
      useStore.setState((prev: any) => ({
        ...prev,
        commesse: Array.isArray(prev?.commesse)
          ? prev.commesse.map((c: any) =>
              c.id === commessa.id ? { ...c, vociComputo: nuoveVoci } : c
            )
          : prev?.commesse,
      }));
    }
  };

  const handleAggiungiDaCatalogo = (item: (typeof VOCI_PREZZARIO_LAZIO)[number]) => {
    const nuova: VoceComputo = normalizzaVoceComputo({
      id: `voce-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      codice: item.codice,
      codicePrezzario: item.codice,
      categoria: item.categoria,
      wbs: item.categoria,
      descrizione: item.descrizione,
      unitaMisura: item.um,
      um: item.um,
      quantita: item.quantita,
      prezzoUnitario: item.prezzoUnitario,
      sicurezza: Boolean(item.sicurezza),
    });

    if (typeof aggiungiVoceComputo === 'function') {
      aggiungiVoceComputo(nuova);
    } else {
      salvaListaVoci([...vociNormalizzate, nuova]);
    }
  };

  const handlePopolaPrezzario = () => {
    const baseTime = Date.now();
    const nuove: VoceComputo[] = VOCI_PREZZARIO_LAZIO.map((item, idx) =>
      normalizzaVoceComputo({
        id: `voce-${baseTime}-${idx}`,
        codice: item.codice,
        codicePrezzario: item.codice,
        categoria: item.categoria,
        wbs: item.categoria,
        descrizione: item.descrizione,
        unitaMisura: item.um,
        um: item.um,
        quantita: item.quantita,
        prezzoUnitario: item.prezzoUnitario,
        sicurezza: Boolean(item.sicurezza),
      })
    );
    salvaListaVoci([...vociNormalizzate, ...nuove]);
  };

  const handleAggiungiManuale = (e: React.FormEvent) => {
    e.preventDefault();
    const desc = descrizioneInput.trim();
    if (!desc) return;
    const cod = codiceInput.trim() || `RM23_MAN_${String(vociNormalizzate.length + 1).padStart(2, '0')}`;
    const qta = Math.max(0, toNum(qtaInput) || 1);
    const pu = Math.max(0, toNum(puInput));

    const nuova: VoceComputo = normalizzaVoceComputo({
      id: `voce-${Date.now()}`,
      codice: cod,
      codicePrezzario: cod,
      categoria: categoriaInput,
      wbs: categoriaInput,
      descrizione: desc,
      unitaMisura: umInput.trim() || 'mq',
      um: umInput.trim() || 'mq',
      quantita: qta,
      prezzoUnitario: pu,
      sicurezza: sicurezzaInput,
    });

    if (typeof aggiungiVoceComputo === 'function') {
      aggiungiVoceComputo(nuova);
    } else {
      salvaListaVoci([...vociNormalizzate, nuova]);
    }

    setCodiceInput('');
    setDescrizioneInput('');
    setQtaInput('1');
    setPuInput('0');
    setSicurezzaInput(false);
  };

  const handleModificaRiga = (
    id: string,
    campo: 'quantita' | 'prezzoUnitario',
    valoreTesto: string
  ) => {
    const num = Math.max(0, toNum(valoreTesto));
    if (typeof aggiornaVoceComputo === 'function') {
      aggiornaVoceComputo(id, { [campo]: num });
    } else {
      salvaListaVoci(
        vociNormalizzate.map((v) =>
          v.id === id ? normalizzaVoceComputo({ ...v, [campo]: num }) : v
        )
      );
    }
  };

  const handleEliminaRiga = (id: string) => {
    if (typeof rimuoviVoceComputo === 'function') {
      rimuoviVoceComputo(id);
    } else {
      salvaListaVoci(vociNormalizzate.filter((v) => v.id !== id));
    }
  };

  const handleEsportaCsv = () => {
    const intestazioni = [
      'N.',
      'Codice',
      'Categoria WBS',
      'Descrizione',
      'U.M.',
      'Quantita',
      'Prezzo Unitario',
      'Importo',
      'Sicurezza',
    ];
    const righe = vociNormalizzate.map((v, idx) => {
      const qta = toNum(v.quantita);
      const pu = toNum(v.prezzoUnitario);
      const importo = qta * pu;
      return [
        String(idx + 1),
        v.codicePrezzario || v.codice || '',
        v.wbs || v.categoria || '',
        `"${String(v.descrizione || '').replace(/"/g, '""')}"`,
        v.um || v.unitaMisura || '',
        qta.toFixed(2).replace('.', ','),
        pu.toFixed(2).replace('.', ','),
        importo.toFixed(2).replace('.', ','),
        v.sicurezza ? 'SI' : 'NO',
      ].join(';');
    });

    const csvContent = [intestazioni.join(';'), ...righe].join('\n');
    const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const codCommessa = commessa.codiceCommessa || commessa.codice || 'commessa';
    a.href = url;
    a.download = `Computo_Metrico_${codCommessa}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const codiceCommessa = commessa.codiceCommessa || commessa.codice || '';

  return (
    <div className="space-y-4">
      <header className="bg-white rounded-xl border border-zinc-300 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-zinc-500">
              <Calculator size={14} className="text-zinc-800" />
              <span>STEP 4 · COMPUTO METRICO ESTIMATIVO</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950 mt-1">
              4. Computo Metrico — {codiceCommessa}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-600 mt-0.5">
              Prezzario Regionale Lazio · {vociNormalizzate.length} voci inserite
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePopolaPrezzario}
              title="Inserisce rapidamente le voci tipo del Prezzario Regionale del Lazio"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors"
            >
              <Sparkles size={14} />
              <span>Popola computo con voci Prezzario</span>
            </button>

            <button
              type="button"
              onClick={handleEsportaCsv}
              title="Esporta le voci del computo metrico in formato foglio di calcolo CSV/Excel"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors"
            >
              <Download size={14} />
              <span>Esporta Excel</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 pt-2 border-t border-zinc-200 text-xs">
          <div>
            <div className="text-zinc-500">Totale Lavori</div>
            <div className="text-sm font-mono font-bold text-zinc-950 tabular-nums">
              {formatEuro(totali.lavori)}
            </div>
          </div>
          <div>
            <div className="text-amber-700">Oneri Sicurezza</div>
            <div className="text-sm font-mono font-bold text-amber-600 tabular-nums">
              {formatEuro(totali.sicurezza)}
            </div>
          </div>
          <div>
            <div className="text-emerald-700">Complessivo</div>
            <div className="text-base font-mono font-bold text-emerald-700 tabular-nums">
              {formatEuro(totali.complessivo)}
            </div>
          </div>
        </div>
      </header>

      <section className="bg-white rounded-xl border border-zinc-300 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-zinc-950">Inserimento rapido da Prezzario Regione Lazio</h2>
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={ricerca}
              onChange={(e) => setRicerca(e.target.value)}
              placeholder="Cerca codice o lavorazione..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-zinc-300 focus:outline-none focus:border-zinc-950"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
          {catalogoFiltrato.map((item) => (
            <div
              key={item.codice}
              className="rounded-lg border border-zinc-200 hover:border-zinc-400 p-3 flex items-start justify-between gap-2 transition-colors"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="text-[11px] font-mono font-semibold text-indigo-700 truncate">
                  {item.codice} • {item.categoria}
                </div>
                <div className="text-xs text-zinc-800 line-clamp-2">{item.descrizione}</div>
                <div className="text-[11px] font-mono text-zinc-500">
                  € {item.prezzoUnitario.toFixed(2)} / {item.um}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleAggiungiDaCatalogo(item)}
                title="Aggiungi questa voce al computo metrico"
                className="shrink-0 w-7 h-7 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 inline-flex items-center justify-center transition-colors"
              >
                <Plus size={14} />
              </button>
            </div>
          ))}
        </div>
      </section>

      <form
        onSubmit={handleAggiungiManuale}
        className="bg-white rounded-xl border border-zinc-300 p-4 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end text-xs"
      >
        <div className="md:col-span-2">
          <label className="block font-semibold text-zinc-700 mb-1">Codice</label>
          <input
            type="text"
            value={codiceInput}
            onChange={(e) => setCodiceInput(e.target.value)}
            placeholder="Es. A 01.02.03"
            className="w-full rounded-lg border border-zinc-300 px-2.5 py-2 focus:outline-none focus:border-zinc-950"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block font-semibold text-zinc-700 mb-1">Categoria WBS</label>
          <select
            value={categoriaInput}
            onChange={(e) => setCategoriaInput(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-2 py-2 focus:outline-none focus:border-zinc-950"
          >
            {CATEGORIE_WBS.filter((c) => c !== 'TUTTE').map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-4">
          <label className="block font-semibold text-zinc-700 mb-1">Descrizione</label>
          <input
            type="text"
            value={descrizioneInput}
            onChange={(e) => setDescrizioneInput(e.target.value)}
            placeholder="Descrizione lavorazione..."
            className="w-full rounded-lg border border-zinc-300 px-2.5 py-2 focus:outline-none focus:border-zinc-950"
          />
        </div>
        <div className="md:col-span-1">
          <label className="block font-semibold text-zinc-700 mb-1">U.M.</label>
          <input
            type="text"
            value={umInput}
            onChange={(e) => setUmInput(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-2 py-2 text-center focus:outline-none focus:border-zinc-950"
          />
        </div>
        <div className="md:col-span-1">
          <label className="block font-semibold text-zinc-700 mb-1">Q.tà</label>
          <input
            type="text"
            value={qtaInput}
            onChange={(e) => setQtaInput(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-2 py-2 text-right focus:outline-none focus:border-zinc-950"
          />
        </div>
        <div className="md:col-span-1">
          <label className="block font-semibold text-zinc-700 mb-1">Prezzo €</label>
          <input
            type="text"
            value={puInput}
            onChange={(e) => setPuInput(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-2 py-2 text-right focus:outline-none focus:border-zinc-950"
          />
        </div>
        <div className="md:col-span-1 flex items-center justify-end gap-2">
          <label className="inline-flex items-center gap-1 text-[11px] text-zinc-700 cursor-pointer">
            <input
              type="checkbox"
              checked={sicurezzaInput}
              onChange={(e) => setSicurezzaInput(e.target.checked)}
              className="rounded border-zinc-300"
            />
            <span>Sic.</span>
          </label>
          <button
            type="submit"
            title="Aggiungi voce personalizzata al computo"
            className="w-8 h-8 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white inline-flex items-center justify-center shrink-0"
          >
            <Plus size={15} />
          </button>
        </div>
      </form>

      <section className="bg-white rounded-xl border border-zinc-300 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIE_WBS.map((cat) => {
            const active = filtroCategoria === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFiltroCategoria(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-200 text-zinc-600 font-semibold">
                <th className="py-2.5 px-2 w-10">#</th>
                <th className="py-2.5 px-2">Codice</th>
                <th className="py-2.5 px-2">Categoria WBS</th>
                <th className="py-2.5 px-2">Descrizione</th>
                <th className="py-2.5 px-2">U.M.</th>
                <th className="py-2.5 px-2 text-right">Quantità</th>
                <th className="py-2.5 px-2 text-right">Prezzo Unit.</th>
                <th className="py-2.5 px-2 text-right">Importo</th>
                <th className="py-2.5 px-2 text-center">Sicurezza</th>
                <th className="py-2.5 px-2 text-center">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {vociFiltrate.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-6 text-center text-zinc-500">
                    Nessuna voce in computo con i filtri attuali.
                  </td>
                </tr>
              ) : (
                vociFiltrate.map((v, index) => {
                  const qta = toNum(v.quantita);
                  const pu = toNum(v.prezzoUnitario);
                  const importo = qta * pu;
                  return (
                    <tr key={v.id} className="hover:bg-zinc-50">
                      <td className="py-2.5 px-2 font-mono font-bold text-zinc-500 tabular-nums">
                        {index + 1}
                      </td>
                      <td className="py-2.5 px-2 font-mono font-semibold text-indigo-700 whitespace-nowrap">
                        {v.codicePrezzario || v.codice}
                      </td>
                      <td className="py-2.5 px-2 text-zinc-700">
                        {v.wbs || v.categoria}
                      </td>
                      <td className="py-2.5 px-2 text-zinc-900 max-w-md">
                        {v.descrizione}
                      </td>
                      <td className="py-2.5 px-2 font-mono text-zinc-700 whitespace-nowrap">
                        {v.um || v.unitaMisura}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <input
                          type="text"
                          defaultValue={String(qta)}
                          onBlur={(e) => handleModificaRiga(v.id, 'quantita', e.target.value)}
                          className="w-16 rounded border border-zinc-200 px-1.5 py-1 text-right font-mono tabular-nums focus:outline-none focus:border-zinc-950"
                        />
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <input
                          type="text"
                          defaultValue={String(pu)}
                          onBlur={(e) => handleModificaRiga(v.id, 'prezzoUnitario', e.target.value)}
                          className="w-20 rounded border border-zinc-200 px-1.5 py-1 text-right font-mono tabular-nums focus:outline-none focus:border-zinc-950"
                        />
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold text-zinc-950 tabular-nums whitespace-nowrap">
                        {formatEuro(importo)}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                            v.sicurezza
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-zinc-100 text-zinc-600'
                          }`}
                        >
                          {v.sicurezza ? 'SI' : 'NO'}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleEliminaRiga(v.id)}
                          title="Elimina voce dal computo"
                          className="p-1.5 rounded text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}