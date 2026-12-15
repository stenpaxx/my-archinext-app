import { useEffect, useState } from 'react';
import {
  FileCheck2,
  Building2,
  MapPin,
  ShieldAlert,
  CheckCircle2,
  Save,
  RotateCcw,
} from 'lucide-react';
import { useAttiva, useStore } from '@/lib/store';

const TESSUTI_PRG_ROMA = [
  'T1 — Città consolidata di impianto storico / ottocentesco',
  'T2 — Città consolidata di impianto novecentesco',
  'T3 — Città consolidata di formazione recente',
  'T4 — Città da ristrutturare',
  'LP — Città della trasformazione / Ambiti di pianificazione',
  'Sistema insediativo storico / Centro Storico (Municipio I)',
];

const TITOLI_ABILITATIVI_ROMA = [
  'CILA (Comunicazione Inizio Lavori Asseverata — art. 6-bis DPR 380/01)',
  'SCIA (Segnalazione Certificata di Inizio Attività)',
  'SCIA Alternativa al Permesso di Costruire',
  'Edilizia Libera (art. 6 DPR 380/01)',
  'Permesso di Costruire',
];

const VINCOLI_PRINCIPALI = [
  'Nessun vincolo rilevato',
  'Soprintendenza Archeologia, Belle Arti e Paesaggio (D.Lgs. 42/2004)',
  'Vincolo Paesaggistico / PTPR Lazio',
  'Fascia di rispetto / Vincolo idrogeologico o ferroviario',
];

export function DueDiligence() {
  const attivaHook = (useAttiva?.() ?? {}) as { commessa?: any; commessaAttiva?: any };
  const commessa = attivaHook.commessa ?? attivaHook.commessaAttiva ?? null;
  const aggiornaCommessa = useStore((s: any) => s?.aggiornaCommessa);

  const [titoloProgetto, setTitoloProgetto] = useState('');
  const [indirizzo, setIndirizzo] = useState('');
  const [municipio, setMunicipio] = useState('Municipio I');
  const [datiCatastali, setDatiCatastali] = useState('');
  const [titoloAbilitativo, setTitoloAbilitativo] = useState(TITOLI_ABILITATIVI_ROMA[0]);
  const [tessutoPrg, setTessutoPrg] = useState(TESSUTI_PRG_ROMA[0]);
  const [vincoloPaesaggistico, setVincoloPaesaggistico] = useState(VINCOLI_PRINCIPALI[1]);
  const [statoLegittimo, setStatoLegittimo] = useState('In verifica su titoli pregressi e catasto');
  const [impresaEsecutrice, setImpresaEsecutrice] = useState('');
  const [noteTecniche, setNoteTecniche] = useState('');
  const [salvato, setSalvato] = useState(false);

  useEffect(() => {
    if (!commessa) return;
    setTitoloProgetto(commessa.titolo ?? '');
    setIndirizzo(commessa.indirizzo ?? '');
    setMunicipio(commessa.municipio ?? 'Municipio I');
    setDatiCatastali(commessa.datiCatastali ?? commessa.catasto ?? '');
    setTitoloAbilitativo(
      commessa.titoloAbilitativo ?? commessa.titoloEdilizio ?? TITOLI_ABILITATIVI_ROMA[0]
    );
    setTessutoPrg(commessa.tessutoPrg ?? commessa.tessutoPRG ?? TESSUTI_PRG_ROMA[0]);
    setVincoloPaesaggistico(
      commessa.vincoloPaesaggistico ?? commessa.vincolo ?? VINCOLI_PRINCIPALI[1]
    );
    setStatoLegittimo(commessa.statoLegittimo ?? 'In verifica su titoli pregressi e catasto');
    setImpresaEsecutrice(commessa.impresaEsecutrice ?? '');
    setNoteTecniche(commessa.noteTecniche ?? commessa.noteDueDiligence ?? '');
  }, [commessa?.id]);

  if (!commessa) {
    return (
      <div className="rounded-xl bg-white border border-zinc-300 p-6 text-sm text-zinc-600">
        Nessuna commessa attiva. Seleziona o crea una commessa dalla barra laterale.
      </div>
    );
  }

  const applicaPatch = (patch: Record<string, unknown>) => {
    if (typeof aggiornaCommessa === 'function') {
      aggiornaCommessa(commessa.id, patch);
      return;
    }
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
  };

  const handleSalva = (e: React.FormEvent) => {
    e.preventDefault();
    applicaPatch({
      titolo: titoloProgetto.trim() || commessa.titolo,
      indirizzo: indirizzo.trim(),
      municipio: municipio.trim() || 'Municipio I',
      datiCatastali: datiCatastali.trim(),
      catasto: datiCatastali.trim(),
      titoloAbilitativo,
      titoloEdilizio: titoloAbilitativo,
      tessutoPrg,
      tessutoPRG: tessutoPrg,
      vincoloPaesaggistico,
      vincolo: vincoloPaesaggistico,
      statoLegittimo,
      impresaEsecutrice: impresaEsecutrice.trim(),
      noteTecniche: noteTecniche.trim(),
      noteDueDiligence: noteTecniche.trim(),
    });
    setSalvato(true);
    window.setTimeout(() => setSalvato(false), 1800);
  };

  const handleRipristina = () => {
    setTitoloProgetto(commessa.titolo ?? '');
    setIndirizzo(commessa.indirizzo ?? '');
    setMunicipio(commessa.municipio ?? 'Municipio I');
    setDatiCatastali(commessa.datiCatastali ?? commessa.catasto ?? '');
    setTitoloAbilitativo(
      commessa.titoloAbilitativo ?? commessa.titoloEdilizio ?? TITOLI_ABILITATIVI_ROMA[0]
    );
    setTessutoPrg(commessa.tessutoPrg ?? commessa.tessutoPRG ?? TESSUTI_PRG_ROMA[0]);
    setVincoloPaesaggistico(
      commessa.vincoloPaesaggistico ?? commessa.vincolo ?? VINCOLI_PRINCIPALI[1]
    );
    setStatoLegittimo(commessa.statoLegittimo ?? 'In verifica su titoli pregressi e catasto');
    setImpresaEsecutrice(commessa.impresaEsecutrice ?? '');
    setNoteTecniche(commessa.noteTecniche ?? commessa.noteDueDiligence ?? '');
  };

  const codiceCommessa = commessa.codice ?? commessa.codiceCommessa ?? '';

  return (
    <form onSubmit={handleSalva} className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3 bg-white rounded-xl border border-zinc-300 p-4 sm:p-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-500">
            <Building2 size={14} className="text-zinc-800" />
            <span>STEP 1 · INQUADRAMENTO CATASTALE, URBANISTICO &amp; VINCOLI</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950 mt-1">
            Due Diligence &amp; PRG
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600 mt-0.5">
            Commessa <strong className="text-zinc-950">{codiceCommessa}</strong> ·{' '}
            {commessa.titolo}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRipristina}
            title="Annulla le modifiche non salvate e ripristina i dati della commessa"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 transition-colors"
          >
            <RotateCcw size={13} />
            <span>Ripristina</span>
          </button>

          <button
            type="submit"
            title="Salva i dati di Due Diligence, PRG e vincoli nella commessa attiva"
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors"
          >
            {salvato ? (
              <CheckCircle2 size={14} className="text-emerald-400" />
            ) : (
              <Save size={14} />
            )}
            <span>{salvato ? 'Salvato' : 'Salva Due Diligence'}</span>
          </button>
        </div>
      </header>

      <section className="bg-white rounded-xl border border-zinc-300 p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-zinc-200 pb-2.5">
          <MapPin size={15} className="text-zinc-800" />
          <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-900">
            Localizzazione &amp; Identificativi Catastali
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
          <div className="md:col-span-6">
            <label className="block font-semibold text-zinc-700 mb-1">Titolo Intervento</label>
            <input
              type="text"
              value={titoloProgetto}
              onChange={(e) => setTitoloProgetto(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-950 focus:outline-none focus:border-zinc-950"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block font-semibold text-zinc-700 mb-1">Municipio Roma</label>
            <input
              type="text"
              value={municipio}
              onChange={(e) => setMunicipio(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-950 focus:outline-none focus:border-zinc-950"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block font-semibold text-zinc-700 mb-1">
              Foglio / Particella / Sub
            </label>
            <input
              type="text"
              value={datiCatastali}
              onChange={(e) => setDatiCatastali(e.target.value)}
              placeholder="Es. Fg. 482 · Part. 119 · Sub. 4"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-950 focus:outline-none focus:border-zinc-950"
            />
          </div>

          <div className="md:col-span-8">
            <label className="block font-semibold text-zinc-700 mb-1">Indirizzo Completo</label>
            <input
              type="text"
              value={indirizzo}
              onChange={(e) => setIndirizzo(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-950 focus:outline-none focus:border-zinc-950"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block font-semibold text-zinc-700 mb-1">Impresa Esecutrice</label>
            <input
              type="text"
              value={impresaEsecutrice}
              onChange={(e) => setImpresaEsecutrice(e.target.value)}
              placeholder="Denominazione / P.IVA"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-950 focus:outline-none focus:border-zinc-950"
            />
          </div>
        </div>
      </section>

      <section className="bg-white rounded-xl border border-zinc-300 p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-zinc-200 pb-2.5">
          <FileCheck2 size={15} className="text-zinc-800" />
          <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-900">
            Titolo Edilizio, PRG &amp; Vincoli
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-zinc-700 mb-1">Titolo Abilitativo</label>
            <select
              value={titoloAbilitativo}
              onChange={(e) => setTitoloAbilitativo(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-950 focus:outline-none focus:border-zinc-950"
            >
              {TITOLI_ABILITATIVI_ROMA.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-zinc-700 mb-1">
              Tessuto / Sistema PRG Roma
            </label>
            <select
              value={tessutoPrg}
              onChange={(e) => setTessutoPrg(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-950 focus:outline-none focus:border-zinc-950"
            >
              {TESSUTI_PRG_ROMA.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-zinc-700 mb-1">
              Vincolo Paesaggistico / Tutela
            </label>
            <select
              value={vincoloPaesaggistico}
              onChange={(e) => setVincoloPaesaggistico(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-950 focus:outline-none focus:border-zinc-950"
            >
              {VINCOLI_PRINCIPALI.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-zinc-700 mb-1">
              Esito Riscontro Stato Legittimo
            </label>
            <input
              type="text"
              value={statoLegittimo}
              onChange={(e) => setStatoLegittimo(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-950 focus:outline-none focus:border-zinc-950"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block font-semibold text-zinc-700 mb-1">
              Note Tecniche, Precedenti Edilizi &amp; Prescrizioni
            </label>
            <textarea
              rows={3}
              value={noteTecniche}
              onChange={(e) => setNoteTecniche(e.target.value)}
              placeholder="Annota estremi licenze/concessioni/DIA/CILA precedenti, protocolli Soprintendenza o verifiche da approfondire..."
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-950 focus:outline-none focus:border-zinc-950"
            />
          </div>
        </div>

        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2">
          <ShieldAlert size={15} className="text-amber-700 shrink-0 mt-0.5" />
          <span>
            Ricorda di verificare la coerenza tra stato legittimo assentito, planimetria
            catastale e tavole comparative (Gialli e Rossi) prima del deposito SUET.
          </span>
        </div>
      </section>
    </form>
  );
}