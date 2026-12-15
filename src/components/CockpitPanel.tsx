import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Calculator,
  Sparkles,
  FileCheck2,
  ShieldCheck,
  Edit3,
  Check,
  X,
  FolderArchive,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import { useStore, useAttiva } from '@/lib/store';
import type { SectionId } from '@/components/Sidebar';

interface CockpitPanelProps {
  activeSection?: SectionId;
  onSelectSection?: (section: SectionId) => void;
}

const STEP_LABELS = [
  '1. Due Diligence & PRG',
  '2. Audit & RAI',
  '3. Abachi Vani & Infissi',
  '4. Computo Metrico',
  '5. Cronoprogramma',
  '6. Relazione SUET',
] as const;

const EMPTY_ARRAY: any[] = [];

const NUMERO_VANI_STIMA_PREDEFINITO = 7;
const SUPERFICIE_MQ_STIMA_PREDEFINITA = 72.8;
const TARIFFA_MQ_STIMA_PREDEFINITA = 305;
const ONERI_SICUREZZA_STIMA_PREDEFINITI = 1820;

const toNum = (val: unknown): number => {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string' && val.trim() !== '') {
    const cleaned = val
      .replace(/€/g, '')
      .replace(/\s+/g, '')
      .replace(/\.(?=\d{3}(?:,|$))/g, '')
      .replace(',', '.');
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

const formatEuroIntero = (val: number): string => {
  const rounded = Math.round(Number.isFinite(val) ? val : 0);
  return `${rounded.toLocaleString('it-IT')} €`;
};

const formatMq = (val: number): string => {
  const safe = Number.isFinite(val) ? val : 0;
  return `${safe.toLocaleString('it-IT', {
    minimumFractionDigits: Number.isInteger(safe) ? 0 : 1,
    maximumFractionDigits: 2,
  })} m²`;
};

const extractVociArray = (raw: unknown): any[] => {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    for (const key of ['voci', 'items', 'righe', 'data', 'list']) {
      if (Array.isArray(obj[key])) return obj[key] as any[];
    }
  }
  return EMPTY_ARRAY;
};

const getVoceImporto = (v: any): number => {
  if (!v || typeof v !== 'object') return 0;
  const diretto = toNum(
    v.importo ?? v.totale ?? v.importoTotale ?? v.importo_totale ?? v.totaleVoce
  );
  if (diretto > 0) return diretto;
  const qta = toNum(v.quantita ?? v.qta ?? v.quantità ?? v.qty ?? v.numero ?? 1);
  const pu = toNum(
    v.prezzoUnitario ??
      v.prezzo_unitario ??
      v.prezzo ??
      v.pu ??
      v.tariffa ??
      v.prezzoUnitarioEuro
  );
  return qta * pu;
};

const isVoceSicurezza = (v: any): boolean => {
  if (!v || typeof v !== 'object') return false;
  if (v.sicurezza === true || v.isSicurezza === true || v.oneriSicurezza === true) return true;
  if (typeof v.sicurezza === 'string') {
    const s = v.sicurezza.trim().toLowerCase();
    if (s === 'true' || s === 'si' || s === 'sì' || s === '1' || s === 'sicurezza') return true;
  }
  const testo = `${v.categoria ?? ''} ${v.wbs ?? ''} ${v.capitolo ?? ''} ${v.codice ?? ''} ${
    v.descrizione ?? ''
  }`.toLowerCase();
  return testo.includes('sicurezza') || testo.includes('psc') || testo.includes('dpcm sicurezza');
};

export function CockpitPanel({ activeSection, onSelectSection }: CockpitPanelProps) {
  const attivaRaw = useAttiva?.();
  const commessa = useMemo(() => {
    if (!attivaRaw || typeof attivaRaw !== 'object') return null;
    const obj = attivaRaw as { commessa?: any; commessaAttiva?: any; id?: string };
    if (obj.commessa) return obj.commessa;
    if (obj.commessaAttiva) return obj.commessaAttiva;
    if (obj.id) return obj;
    return null;
  }, [attivaRaw]);

  const commessaId = commessa?.id ?? '';

  // Selettori Zustand puri con riferimenti stabili (niente array/oggetti nuovi inline)
  const vaniPerCommessa = useStore((s: any) =>
    commessaId ? s?.vani?.[commessaId] : undefined
  );
  const vociPerCommessa = useStore((s: any) =>
    commessaId ? s?.voci?.[commessaId] : undefined
  );
  const vociComputoPerCommessa = useStore((s: any) =>
    commessaId ? s?.vociComputo?.[commessaId] : undefined
  );
  const computoPerCommessa = useStore((s: any) =>
    commessaId ? s?.computo?.[commessaId] : undefined
  );
  const rawSteps = useStore((s: any) => {
    if (!commessaId) return undefined;
    return (
      s?.steps?.[commessaId] ??
      s?.stepCompletati?.[commessaId] ??
      s?.statoStep?.[commessaId]
    );
  });

  const aggiornaCommessa = useStore((s: any) => s?.aggiornaCommessa);
  const toggleStep = useStore((s: any) => s?.toggleStep);

  const [assistenteTab, setAssistenteTab] = useState<'generale' | 'urbanistica' | 'ambiente'>(
    'generale'
  );
  const [editingDD, setEditingDD] = useState(false);

  const [catastoForm, setCatastoForm] = useState('');
  const [titoloForm, setTitoloForm] = useState('');
  const [vincoloForm, setVincoloForm] = useState('');
  const [impresaForm, setImpresaForm] = useState('');
  const [soprintendenzaForm, setSoprintendenzaForm] = useState('');
  const [noteDDForm, setNoteDDForm] = useState('');

  useEffect(() => {
    if (!commessa) return;
    setCatastoForm(commessa.datiCatastali ?? commessa.catasto ?? 'T1 · Dati censiti');
    setTitoloForm(
      commessa.titoloAbilitativo ?? commessa.titoloEdilizio ?? 'Manutenzione Straordinaria CILA'
    );
    setVincoloForm(commessa.vincoloPaesaggistico ?? commessa.vincolo ?? 'Soprintendenza');
    setImpresaForm(commessa.impresaEsecutrice ?? commessa.impresa ?? '');
    setSoprintendenzaForm(commessa.estremiSoprintendenza ?? commessa.soprintendenza ?? '');
    setNoteDDForm(commessa.noteTecniche ?? commessa.noteDueDiligence ?? '');
    setEditingDD(false);
  }, [commessa?.id]);

  const vaniList = useMemo(() => {
    if (Array.isArray(vaniPerCommessa) && vaniPerCommessa.length > 0) return vaniPerCommessa;
    if (Array.isArray(commessa?.vani) && commessa.vani.length > 0) return commessa.vani;
    return EMPTY_ARRAY;
  }, [vaniPerCommessa, commessa?.vani]);

  const vociList = useMemo(() => {
    const sources = [
      vociPerCommessa,
      vociComputoPerCommessa,
      computoPerCommessa,
      commessa?.vociComputo,
      commessa?.voci,
    ];
    for (const src of sources) {
      const arr = extractVociArray(src);
      if (arr.length > 0) return arr;
    }
    return EMPTY_ARRAY;
  }, [
    vociPerCommessa,
    vociComputoPerCommessa,
    computoPerCommessa,
    commessa?.vociComputo,
    commessa?.voci,
  ]);

  const mqCalcolatiDaVani = useMemo(
    () =>
      vaniList.reduce(
        (acc: number, v: any) =>
          acc + toNum(v?.superficie ?? v?.sup ?? v?.mq ?? v?.area ?? v?.superficieMq),
        0
      ),
    [vaniList]
  );

  const stimaEconomica = useMemo(() => {
    const haVaniReali = vaniList.length > 0 && mqCalcolatiDaVani > 0;
    const numeroVani = haVaniReali ? vaniList.length : NUMERO_VANI_STIMA_PREDEFINITO;
    const superficieMq = haVaniReali ? mqCalcolatiDaVani : SUPERFICIE_MQ_STIMA_PREDEFINITA;
    const tariffaMq = TARIFFA_MQ_STIMA_PREDEFINITA;
    const lavoriMisura = Math.round(superficieMq * tariffaMq);
    const oneriSicurezza = ONERI_SICUREZZA_STIMA_PREDEFINITI;
    const totaleStimato = lavoriMisura + oneriSicurezza;

    return {
      numeroVani,
      superficieMq,
      tariffaMq,
      lavoriMisura,
      oneriSicurezza,
      totaleStimato,
      isStimaDaVani: haVaniReali,
    };
  }, [vaniList.length, mqCalcolatiDaVani]);

  const computoInseritoStats = useMemo(() => {
    let lavori = 0;
    let sicurezza = 0;
    for (const v of vociList) {
      const imp = getVoceImporto(v);
      if (isVoceSicurezza(v)) {
        sicurezza += imp;
      } else {
        lavori += imp;
      }
    }
    return {
      count: vociList.length,
      lavori,
      sicurezza,
      totale: lavori + sicurezza,
    };
  }, [vociList]);

  const effectiveSteps = rawSteps ?? commessa?.steps;

  const stepsStatus = useMemo(
    () => Array.from({ length: 6 }, (_, idx) => Boolean(effectiveSteps?.[idx])),
    [effectiveSteps]
  );

  if (!commessa) {
    return (
      <div className="rounded-2xl bg-zinc-950 text-zinc-100 border border-zinc-800 p-5 text-xs text-zinc-400">
        Nessuna commessa attiva selezionata.
      </div>
    );
  }

  const goTo = (section: SectionId) => {
    onSelectSection?.(section);
  };

  const handleToggleStep = (idx: number) => {
    if (typeof toggleStep === 'function') {
      toggleStep(commessa.id, idx);
      return;
    }
    useStore.setState((prev: any) => {
      const baseArr =
        prev?.steps?.[commessa.id] ??
        prev?.stepCompletati?.[commessa.id] ??
        prev?.statoStep?.[commessa.id] ??
        [];
      const currentArr = Array.from({ length: 6 }, (_, i) => Boolean(baseArr?.[i]));
      currentArr[idx] = !currentArr[idx];
      return {
        ...prev,
        steps: {
          ...(prev?.steps ?? {}),
          [commessa.id]: currentArr,
        },
      };
    });
  };

  const handleSalvaDD = (e: FormEvent) => {
    e.preventDefault();
    const patch = {
      catasto: catastoForm.trim() || 'T1 · Dati censiti',
      datiCatastali: catastoForm.trim() || 'T1 · Dati censiti',
      titoloEdilizio: titoloForm.trim() || 'Manutenzione Straordinaria CILA',
      titoloAbilitativo: titoloForm.trim() || 'Manutenzione Straordinaria CILA',
      vincolo: vincoloForm.trim() || 'Soprintendenza',
      vincoloPaesaggistico: vincoloForm.trim() || 'Soprintendenza',
      impresaEsecutrice: impresaForm.trim(),
      estremiSoprintendenza: soprintendenzaForm.trim(),
      noteDueDiligence: noteDDForm.trim(),
      noteTecniche: noteDDForm.trim(),
    };

    if (typeof aggiornaCommessa === 'function') {
      aggiornaCommessa(commessa.id, patch);
    } else {
      useStore.setState((prev: any) => ({
        ...prev,
        commesse: Array.isArray(prev?.commesse)
          ? prev.commesse.map((c: any) => (c.id === commessa.id ? { ...c, ...patch } : c))
          : prev?.commesse,
        commessaAttiva:
          prev?.commessaAttiva?.id === commessa.id
            ? { ...prev.commessaAttiva, ...patch }
            : prev?.commessaAttiva,
      }));
    }
    setEditingDD(false);
  };

  const titoloCommessa = commessa.titolo || 'Ristrutturazione Appartamento Centro Storico';
  const municipioLabel = commessa.municipio || 'Municipio I';
  const titoloAbilitativoLabel =
    commessa.titoloAbilitativo ?? commessa.titoloEdilizio ?? 'Manutenzione Straordinaria CILA';
  const catastoLabel = commessa.datiCatastali ?? commessa.catasto ?? 'T1 · Dati censiti';
  const vincoloLabel = commessa.vincoloPaesaggistico ?? commessa.vincolo ?? 'Soprintendenza';

  const completatiCount = stepsStatus.filter(Boolean).length;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-zinc-950 text-zinc-100 border border-zinc-800 p-4 sm:p-5 shadow-md space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calculator size={15} className="text-zinc-300 shrink-0" />
            <h2 className="text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-200">
              QUADRO ECONOMICO LIVE
            </h2>
          </div>

          <span
            title={
              stimaEconomica.isStimaDaVani
                ? 'Stima calcolata dinamicamente sui metri quadri dei vani inseriti'
                : 'Stima parametrica calcolata su 72,8 m² e 7 vani tipo (305 €/m²)'
            }
            className="inline-flex items-center rounded-md bg-zinc-900 border border-zinc-700 px-2.5 py-1 text-[10px] font-mono font-semibold text-zinc-200"
          >
            {stimaEconomica.isStimaDaVani ? 'Stima da Vani mq' : 'Stima da Audit mq'}
          </span>
        </div>

        <div className="flex items-baseline justify-between gap-3 pt-0.5">
          <span className="text-xs text-zinc-400">Totale Stimato (IVA escl.)</span>
          <span className="text-2xl sm:text-[26px] font-mono font-bold tracking-tight text-white tabular-nums">
            {formatEuroIntero(stimaEconomica.totaleStimato)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-zinc-900/90 border border-zinc-800 p-3 space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
              LAVORI A MISURA
            </div>
            <div className="text-sm sm:text-base font-mono font-bold text-white tabular-nums">
              {formatEuroIntero(stimaEconomica.lavoriMisura)}
            </div>
          </div>

          <div className="rounded-xl bg-zinc-900/90 border border-zinc-800 p-3 space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300/90">
              ONERI SICUREZZA
            </div>
            <div className="text-sm sm:text-base font-mono font-bold text-amber-300 tabular-nums">
              {stimaEconomica.oneriSicurezza.toLocaleString('it-IT')} €
            </div>
          </div>
        </div>

        <div className="pt-2.5 border-t border-zinc-800/90 flex items-center justify-between gap-2 text-xs">
          <span className="text-zinc-400 tabular-nums">
            Superficie ({stimaEconomica.numeroVani} vani)
          </span>
          <span className="font-mono font-medium text-zinc-200 tabular-nums">
            {formatMq(stimaEconomica.superficieMq)} ({stimaEconomica.tariffaMq} €/m²)
          </span>
        </div>

        {computoInseritoStats.count > 0 && (
          <div className="rounded-xl bg-zinc-900/70 border border-zinc-800/80 px-3 py-2 flex items-center justify-between gap-2 text-[11px] font-mono">
            <span className="text-zinc-400">
              Voci Prezzario in tabella ({computoInseritoStats.count})
            </span>
            <span className="text-emerald-300 font-semibold tabular-nums">
              {formatEuroIntero(computoInseritoStats.totale)}
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => goTo('computo')}
            title="Apri il Computo Metrico Estimativo con il Prezzario Regionale del Lazio"
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors border ${
              activeSection === 'computo'
                ? 'bg-white text-zinc-950 border-white'
                : 'bg-zinc-900 text-zinc-100 border-zinc-700 hover:bg-zinc-800 hover:text-white'
            }`}
          >
            <Calculator size={13} />
            <span>Computo Metrico</span>
          </button>

          <button
            type="button"
            onClick={() => goTo('documenti')}
            title="Apri il Cassetto Documentale per caricare file CSV, visure o planimetrie"
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors border ${
              activeSection === 'documenti'
                ? 'bg-white text-zinc-950 border-white'
                : 'bg-zinc-900 text-zinc-100 border-zinc-700 hover:bg-zinc-800 hover:text-white'
            }`}
          >
            <FolderArchive size={13} />
            <span>Cassetto &amp; Dati</span>
          </button>
        </div>
      </section>

      <section className="rounded-2xl bg-zinc-950 text-zinc-100 border border-zinc-800 p-4 sm:p-5 shadow-md space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <Sparkles size={15} className="text-zinc-300 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <h2 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white">
                ASSISTENTE TECNICO
              </h2>
              <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                {titoloAbilitativoLabel} · {municipioLabel} · PRG Roma
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-zinc-900 p-1 border border-zinc-800">
          <button
            type="button"
            onClick={() => setAssistenteTab('generale')}
            title="Mostra indicazioni operative generali su CILA, catasto e allineamento elaborati"
            className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
              assistenteTab === 'generale'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            Generale
          </button>
          <button
            type="button"
            onClick={() => setAssistenteTab('urbanistica')}
            title="Mostra verifiche urbanistiche PRG Roma Capitale, RAI e norme igienico-sanitarie"
            className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
              assistenteTab === 'urbanistica'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            Urbanistica
          </button>
          <button
            type="button"
            onClick={() => setAssistenteTab('ambiente')}
            title="Mostra verifiche su vincoli paesaggistici, Soprintendenza, VMC e impianti"
            className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
              assistenteTab === 'ambiente'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            Ambiente
          </button>
        </div>

        {assistenteTab === 'generale' && (
          <div className="space-y-2.5 text-xs">
            <div className="rounded-xl bg-zinc-900/90 border border-zinc-800 p-3 text-zinc-200 leading-relaxed">
              {titoloAbilitativoLabel} · {municipioLabel} (&ldquo;{titoloCommessa}&rdquo;):
              riscontra visura/planimetria catastale, assenza parti strutturali e tessuto T1.
            </div>

            <div className="rounded-xl bg-zinc-900/90 border border-zinc-800 p-3 text-zinc-200 leading-relaxed">
              Da completare in Due Diligence: titolo legittimante, impresa esecutrice, estremi
              Soprintendenza.
            </div>

            <div className="rounded-xl bg-zinc-900/90 border border-zinc-800 p-3 text-zinc-200 leading-relaxed">
              Allinea dati di Due Diligence, abachi vani, verifiche RAI e voci del Prezzario
              Regionale del Lazio prima del deposito.
            </div>
          </div>
        )}

        {assistenteTab === 'urbanistica' && (
          <div className="space-y-2.5 text-xs">
            <div className="rounded-xl bg-zinc-900/90 border border-zinc-800 p-3 text-zinc-200 leading-relaxed">
              PRG Roma Capitale ({municipioLabel}): verifica coerenza destinazione d&apos;uso e
              disciplina di tessuto prima della redazione della relazione asseverata SUET.
            </div>
            <div className="rounded-xl bg-zinc-900/90 border border-zinc-800 p-3 text-zinc-200 leading-relaxed">
              Requisiti igienico-sanitari (DM 05/07/1975 e Regolamento Edilizio Roma): verifica RAI
              ≥ 1/8, altezze minime e aerazione forzata / VMC per locali di servizio.
            </div>
          </div>
        )}

        {assistenteTab === 'ambiente' && (
          <div className="space-y-2.5 text-xs">
            <div className="rounded-xl bg-zinc-900/90 border border-zinc-800 p-3 text-zinc-200 leading-relaxed">
              Vincoli e tutele ({vincoloLabel}): verifica eventuale autorizzazione o parere
              preventivo prima dell&apos;avvio delle opere interne e degli impianti.
            </div>
            <div className="rounded-xl bg-zinc-900/90 border border-zinc-800 p-3 text-zinc-200 leading-relaxed">
              Impianti e sicurezza (DM 37/08 · CEI 64-8): predisponi progetto/schema impianti e
              oneri di sicurezza di cantiere coerenti con le lavorazioni previste.
            </div>
          </div>
        )}

        <div className="pt-1">
          <button
            type="button"
            onClick={() => goTo('bozze' as SectionId)}
            title="Apri la Relazione SUET per preparare e verificare la bozza di asseverazione"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 px-3.5 py-2.5 text-xs font-semibold text-white transition-colors"
          >
            <FileCheck2 size={14} className="text-zinc-300" />
            <span>Apri Relazione SUET</span>
          </button>
        </div>
      </section>

      <section className="rounded-2xl bg-zinc-950 text-zinc-100 border border-zinc-800 p-4 sm:p-5 shadow-md space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck size={15} className="text-zinc-300 shrink-0" />
            <h2 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white">
              DUE DILIGENCE, CONFORMITÀ &amp; ATTI
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setEditingDD((v) => !v)}
            title={
              editingDD
                ? 'Chiudi la modifica rapida dei dati di Due Diligence'
                : 'Modifica rapidamente catasto, titolo edilizio, vincoli e impresa'
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition-colors"
          >
            {editingDD ? <X size={12} /> : <Edit3 size={12} />}
            <span>{editingDD ? 'Chiudi' : 'Scheda DD'}</span>
          </button>
        </div>

        {!editingDD ? (
          <div className="space-y-2 text-xs">
            <div className="rounded-xl bg-zinc-900/90 border border-zinc-800/90 px-3 py-2.5 flex items-center justify-between gap-2">
              <span className="text-zinc-400">Catasto &amp; PRG</span>
              <span className="font-mono font-semibold text-white text-right">{catastoLabel}</span>
            </div>

            <div className="rounded-xl bg-zinc-900/90 border border-zinc-800/90 px-3 py-2.5 flex items-center justify-between gap-2">
              <span className="text-zinc-400 shrink-0">Titolo Abilitativo</span>
              <span className="font-semibold text-white text-right truncate">
                {titoloAbilitativoLabel}
              </span>
            </div>

            <div className="rounded-xl bg-zinc-900/90 border border-zinc-800/90 px-3 py-2.5 flex items-center justify-between gap-2">
              <span className="text-zinc-400">Vincolo Paesaggistico</span>
              <span className="font-semibold text-amber-300 text-right inline-flex items-center gap-1">
                <span>⚠</span>
                <span>{vincoloLabel}</span>
              </span>
            </div>

            {(commessa.impresaEsecutrice || commessa.estremiSoprintendenza) && (
              <div className="rounded-xl bg-zinc-900/70 border border-zinc-800/80 px-3 py-2 space-y-1 text-[11px] text-zinc-300">
                {commessa.impresaEsecutrice && (
                  <div>
                    <span className="text-zinc-400">Impresa:</span> {commessa.impresaEsecutrice}
                  </div>
                )}
                {commessa.estremiSoprintendenza && (
                  <div>
                    <span className="text-zinc-400">Estremi vincolo:</span>{' '}
                    {commessa.estremiSoprintendenza}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSalvaDD} className="space-y-2.5 text-xs pt-1">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Catasto &amp; PRG</label>
              <input
                type="text"
                value={catastoForm}
                onChange={(e) => setCatastoForm(e.target.value)}
                className="w-full rounded-lg bg-zinc-900 border border-zinc-700 px-2.5 py-1.5 text-white focus:outline-none focus:border-white"
              />
            </div>

            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Titolo Abilitativo</label>
              <input
                type="text"
                value={titoloForm}
                onChange={(e) => setTitoloForm(e.target.value)}
                className="w-full rounded-lg bg-zinc-900 border border-zinc-700 px-2.5 py-1.5 text-white focus:outline-none focus:border-white"
              />
            </div>

            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">
                Vincolo Paesaggistico / Tutela
              </label>
              <input
                type="text"
                value={vincoloForm}
                onChange={(e) => setVincoloForm(e.target.value)}
                className="w-full rounded-lg bg-zinc-900 border border-zinc-700 px-2.5 py-1.5 text-white focus:outline-none focus:border-white"
              />
            </div>

            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Impresa Esecutrice</label>
              <input
                type="text"
                value={impresaForm}
                onChange={(e) => setImpresaForm(e.target.value)}
                placeholder="Ragione sociale / P.IVA"
                className="w-full rounded-lg bg-zinc-900 border border-zinc-700 px-2.5 py-1.5 text-white placeholder:text-zinc-500 focus:outline-none focus:border-white"
              />
            </div>

            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">
                Estremi Soprintendenza / Atti
              </label>
              <input
                type="text"
                value={soprintendenzaForm}
                onChange={(e) => setSoprintendenzaForm(e.target.value)}
                placeholder="Protocollo o pratica"
                className="w-full rounded-lg bg-zinc-900 border border-zinc-700 px-2.5 py-1.5 text-white placeholder:text-zinc-500 focus:outline-none focus:border-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingDD(false)}
                title="Annulla le modifiche alla scheda Due Diligence"
                className="rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:text-white"
              >
                Annulla
              </button>
              <button
                type="submit"
                title="Salva i dati di Due Diligence nella commessa attiva"
                className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
              >
                <Check size={13} />
                <span>Salva DD</span>
              </button>
            </div>
          </form>
        )}

        <div className="pt-2 border-t border-zinc-800/90 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-zinc-400">
            <span>Checklist Step Commessa</span>
            <span className="tabular-nums text-zinc-300">{completatiCount}/6</span>
          </div>
          <div className="grid grid-cols-1 gap-1">
            {STEP_LABELS.map((label, idx) => {
              const done = stepsStatus[idx];
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => handleToggleStep(idx)}
                  title={
                    done
                      ? `Segna "${label}" come non completato`
                      : `Segna "${label}" come completato`
                  }
                  className="w-full flex items-center justify-between rounded-lg px-2 py-1 text-[11px] text-left hover:bg-zinc-900 transition-colors"
                >
                  <span className={done ? 'text-zinc-200' : 'text-zinc-400'}>{label}</span>
                  {done ? (
                    <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                  ) : (
                    <Circle size={13} className="text-zinc-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}