import { useEffect, useState, type FormEvent } from 'react';
import {
  FileCheck2,
  Building2,
  MapPin,
  ShieldAlert,
  CheckCircle2,
  Save,
  RotateCcw,
  RefreshCw,
  Plus,
  Minus,
  ExternalLink,
  Search,
  Sparkles,
} from 'lucide-react';
import { useAttiva, useStore } from '@/lib/store';

const TESSUTI_PRG_ROMA = [
  'T1 — Città consolidata di impianto storico / ottocentesco',
  'T2 — Città consolidata di impianto novecentesco',
  'T3 — Città consolidata di formazione recente',
  'T4 — Città da ristrutturare',
  'LP — Città della trasformazione / Ambiti di pianificazione',
  'Sistema insediativo storico / Centro Storico (Municipio I)',
] as const;

const TITOLI_ABILITATIVI_ROMA = [
  'CILA (Comunicazione Inizio Lavori Asseverata — art. 6-bis DPR 380/01)',
  'SCIA (Segnalazione Certificata di Inizio Attività)',
  'SCIA Alternativa al Permesso di Costruire',
  'Edilizia Libera (art. 6 DPR 380/01)',
  'Permesso di Costruire',
] as const;

const VINCOLI_PRINCIPALI = [
  'Nessun vincolo rilevato',
  'Soprintendenza Archeologia, Belle Arti e Paesaggio (D.Lgs. 42/2004)',
  'Vincolo Paesaggistico / PTPR Lazio',
  'Fascia di rispetto / Vincolo idrogeologico o ferroviario',
] as const;

interface AddressDetails {
  road?: string;
  suburb?: string;
  neighbourhood?: string;
  quarter?: string;
  city_district?: string;
  borough?: string;
  city?: string;
  town?: string;
  postcode?: string;
}

interface SuggerimentoIndirizzo {
  place_id: number | string;
  display_name: string;
  lat: string;
  lon: string;
  address?: AddressDetails;
}

interface EsitoPrgLocalizzazione {
  tessuto: string;
  vincoloSuggerito?: string;
  riferimentoNorma: string;
}

const ROMA_COORDS: [number, number] = [41.8986, 12.4768];
const FORMAPS_URL = 'https://formaps.it';

const ZONE_CENTRO_STORICO_T1 = [
  'centro storico',
  'rione',
  'monti',
  'trevi',
  'colonna',
  'campo marzio',
  'ponte',
  'parione',
  'regola',
  'sant eustachio',
  "sant'eustachio",
  'pigna',
  'campitelli',
  'sant angelo',
  "sant'angelo",
  'ripa',
  'trastevere',
  'borgo',
  'esquilino',
  'celio',
  'testaccio',
  'san saba',
  'prati',
  'ludovisi',
  'sallustiano',
  'castro pretorio',
  'via giulia',
  'via del boschetto',
  'via del corso',
  'corso vittorio',
  'largo di torre argentina',
  'piazza navona',
  'campo de fiori',
  "campo de' fiori",
  'via veneto',
  'via nazionale',
  'via cavour',
];

const ZONE_T2_NOVECENTO = [
  'flaminio',
  'parioli',
  'pinciano',
  'salario',
  'trieste',
  'nomentano',
  'san lorenzo',
  'tiburtino',
  'prenestino',
  'tuscolano',
  'appio',
  'ostiense',
  'garbatella',
  'marconi',
  'portuense',
  'gianicolense',
  'monteverde',
  'aurelio',
  'delle vittorie',
  'prati fiscali',
  'africano',
  'bologna',
];

const ZONE_T3_RECENTE = [
  'eur',
  'laurentino',
  'torrino',
  'spinaceto',
  'cinecitta',
  'cinecittà',
  'don bosco',
  'centocelle',
  'torre spaccata',
  'alessandrino',
  'colli aniene',
  'talenti',
  'montesacro',
  'conca d oro',
  "conca d'oro",
  'balduina',
  'trionfale',
  'primavalle',
  'boccea',
  'bravetta',
  'pisana',
  'magliana',
  'corviale',
  'ostia',
  'lido di ostia',
  'casal palocco',
  'axa',
  'infernetto',
];

function rilevaTessutoPrgDaLocalizzazione(params: {
  testo: string;
  lat: number;
  lon: number;
  address?: AddressDetails;
}): EsitoPrgLocalizzazione {
  const addr = params.address ?? {};
  const haystack = [
    params.testo,
    addr.road,
    addr.suburb,
    addr.neighbourhood,
    addr.quarter,
    addr.city_district,
    addr.borough,
    addr.postcode,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  const cap = (addr.postcode ?? '').trim();
  const isCapCentro = /^001(18|21|22|23|24|35|84|85|86|87)$/.test(cap);

  if (isCapCentro || ZONE_CENTRO_STORICO_T1.some((k) => haystack.includes(k))) {
    return {
      tessuto: 'Sistema insediativo storico / Centro Storico (Municipio I)',
      vincoloSuggerito: 'Soprintendenza Archeologia, Belle Arti e Paesaggio (D.Lgs. 42/2004)',
      riferimentoNorma:
        'NTA PRG Roma · Città Storica / Carta della Qualità (art. 12–16 / Tessuto T1)',
    };
  }

  if (ZONE_T2_NOVECENTO.some((k) => haystack.includes(k))) {
    return {
      tessuto: 'T2 — Città consolidata di impianto novecentesco',
      vincoloSuggerito: 'Vincolo Paesaggistico / PTPR Lazio',
      riferimentoNorma: 'NTA PRG Roma · Tessuto T2 / Riscontro Carta della Qualità',
    };
  }

  if (ZONE_T3_RECENTE.some((k) => haystack.includes(k))) {
    return {
      tessuto: 'T3 — Città consolidata di formazione recente',
      riferimentoNorma: 'NTA PRG Roma · Tessuto T3 (Città Consolidata)',
    };
  }

  const distCentro = Math.hypot(params.lat - ROMA_COORDS[0], params.lon - ROMA_COORDS[1]);
  if (distCentro < 0.022) {
    return {
      tessuto: 'T1 — Città consolidata di impianto storico / ottocentesco',
      vincoloSuggerito: 'Soprintendenza Archeologia, Belle Arti e Paesaggio (D.Lgs. 42/2004)',
      riferimentoNorma: 'NTA PRG Roma · Tessuto T1 / Ambito Carta della Qualità',
    };
  }

  return {
    tessuto: 'T2 — Città consolidata di impianto novecentesco',
    riferimentoNorma: 'NTA PRG Roma · Tessuto T2 (da confermare su elaborati PRG)',
  };
}

function ricavaMunicipioDaIndirizzo(testo: string, address?: AddressDetails): string {
  const hay = [
    testo,
    address?.suburb,
    address?.neighbourhood,
    address?.quarter,
    address?.city_district,
    address?.borough,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (
    ZONE_CENTRO_STORICO_T1.some((k) => hay.includes(k)) ||
    ['prati', 'testaccio', 'san saba', 'esquilino', 'trastevere'].some((k) => hay.includes(k))
  ) {
    return 'Municipio I';
  }
  if (['parioli', 'pinciano', 'salario', 'trieste', 'nomentano'].some((k) => hay.includes(k))) {
    return 'Municipio II';
  }
  if (['montesacro', 'talenti', 'conca d oro', "conca d'oro"].some((k) => hay.includes(k))) {
    return 'Municipio III';
  }
  if (['san lorenzo', 'tiburtino', 'colli aniene'].some((k) => hay.includes(k))) {
    return 'Municipio IV';
  }
  if (['prenestino', 'centocelle', 'pigneto'].some((k) => hay.includes(k))) {
    return 'Municipio V';
  }
  if (['tuscolano', 'appio', 'don bosco', 'cinecitta', 'cinecittà'].some((k) => hay.includes(k))) {
    return 'Municipio VII';
  }
  if (['ostiense', 'garbatella', 'marconi'].some((k) => hay.includes(k))) {
    return 'Municipio VIII';
  }
  if (['eur', 'laurentino', 'torrino', 'spinaceto'].some((k) => hay.includes(k))) {
    return 'Municipio IX';
  }
  if (['ostia', 'lido di ostia', 'casal palocco', 'infernetto'].some((k) => hay.includes(k))) {
    return 'Municipio X';
  }
  if (['monteverde', 'gianicolense', 'portuense', 'corviale'].some((k) => hay.includes(k))) {
    return 'Municipio XII';
  }
  if (['aurelio', 'boccea'].some((k) => hay.includes(k))) {
    return 'Municipio XIII';
  }
  if (['trionfale', 'balduina', 'primavalle'].some((k) => hay.includes(k))) {
    return 'Municipio XIV';
  }
  if (['flaminio', 'delle vittorie'].some((k) => hay.includes(k))) {
    return 'Municipio XV';
  }
  return 'Municipio I';
}

export function DueDiligence() {
  const attivaHook = (useAttiva?.() ?? {}) as { commessa?: any; commessaAttiva?: any };
  const commessa = attivaHook.commessa ?? attivaHook.commessaAttiva ?? null;
  const aggiornaCommessa = useStore((s: any) => s?.aggiornaCommessa);

  const [titoloProgetto, setTitoloProgetto] = useState('');
  const [indirizzo, setIndirizzo] = useState('');
  const [municipio, setMunicipio] = useState('Municipio I');
  const [datiCatastali, setDatiCatastali] = useState('');
  const [titoloAbilitativo, setTitoloAbilitativo] = useState<string>(TITOLI_ABILITATIVI_ROMA[0]);
  const [tessutoPrg, setTessutoPrg] = useState<string>(TESSUTI_PRG_ROMA[0]);
  const [vincoloPaesaggistico, setVincoloPaesaggistico] = useState<string>(VINCOLI_PRINCIPALI[1]);
  const [statoLegittimo, setStatoLegittimo] = useState('In verifica su titoli pregressi e catasto');
  const [impresaEsecutrice, setImpresaEsecutrice] = useState('');
  const [noteTecniche, setNoteTecniche] = useState('');
  const [salvato, setSalvato] = useState(false);

  const [coords, setCoords] = useState<[number, number]>(ROMA_COORDS);
  const [zoom, setZoom] = useState<number>(16);
  const [mapLabel, setMapLabel] = useState('Roma (coordinate di riferimento)');
  const [riferimentoNorma, setRiferimentoNorma] = useState(
    'NTA PRG Roma · Carta della Qualità (in attesa selezione indirizzo)'
  );
  const [loadingMap, setLoadingMap] = useState(false);
  const [suggerimenti, setSuggerimenti] = useState<SuggerimentoIndirizzo[]>([]);
  const [mostraSuggerimenti, setMostraSuggerimenti] = useState(false);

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

  const applicaRiconoscimentoPrg = (
    testoIndirizzo: string,
    lat: number,
    lon: number,
    address?: AddressDetails
  ) => {
    const esito = rilevaTessutoPrgDaLocalizzazione({
      testo: testoIndirizzo,
      lat,
      lon,
      address,
    });
    setTessutoPrg(esito.tessuto);
    setRiferimentoNorma(esito.riferimentoNorma);
    setMunicipio(ricavaMunicipioDaIndirizzo(testoIndirizzo, address));
    if (esito.vincoloSuggerito) {
      setVincoloPaesaggistico(esito.vincoloSuggerito);
    }
  };

  const cercaSuggerimentiIndirizzo = async (queryTesto: string) => {
    const pulito = queryTesto.trim();
    if (pulito.length < 3) {
      setSuggerimenti([]);
      return;
    }

    setLoadingMap(true);
    try {
      const queryCompleta = pulito.toLowerCase().includes('roma')
        ? pulito
        : `${pulito}, Roma, Italia`;
      const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&q=${encodeURIComponent(
        queryCompleta
      )}`;
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('Ricerca indirizzo non disponibile');
      const items = (await res.json()) as SuggerimentoIndirizzo[];
      const validi = Array.isArray(items)
        ? items.filter((it) => it && it.lat && it.lon && it.display_name)
        : [];
      setSuggerimenti(validi);
      if (validi.length > 0) {
        const lat = parseFloat(validi[0].lat);
        const lon = parseFloat(validi[0].lon);
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          setCoords([lat, lon]);
          setMapLabel(pulito);
          applicaRiconoscimentoPrg(pulito, lat, lon, validi[0].address);
        }
      } else {
        applicaRiconoscimentoPrg(pulito, coords[0], coords[1]);
      }
    } catch {
      setSuggerimenti([]);
      applicaRiconoscimentoPrg(pulito, coords[0], coords[1]);
    } finally {
      setLoadingMap(false);
    }
  };

  useEffect(() => {
    const pulito = indirizzo.trim();
    if (!pulito) {
      setCoords(ROMA_COORDS);
      setSuggerimenti([]);
      setMapLabel('Roma (coordinate di riferimento)');
      return;
    }

    const t = window.setTimeout(() => {
      void cercaSuggerimentiIndirizzo(pulito);
    }, 350);
    return () => window.clearTimeout(t);
  }, [indirizzo]);

  const selezionaSuggerimento = (item: SuggerimentoIndirizzo) => {
    const lat = parseFloat(item.lat);
    const lon = parseFloat(item.lon);
    const labelBreve = item.display_name.split(',').slice(0, 3).join(',').trim() || item.display_name;
    setIndirizzo(labelBreve);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      setCoords([lat, lon]);
      setMapLabel(labelBreve);
      applicaRiconoscimentoPrg(item.display_name, lat, lon, item.address);
    }
    setMostraSuggerimenti(false);
  };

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

  const handleSalva = (e: FormEvent) => {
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
  const [lat, lon] = coords;
  const delta = 0.0045 * Math.pow(2, 16 - zoom);
  const bbox = `${(lon - delta * 1.4).toFixed(6)},${(lat - delta).toFixed(6)},${(
    lon +
    delta * 1.4
  ).toFixed(6)},${(lat + delta).toFixed(6)}`;
  const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(
    bbox
  )}&layer=mapnik&marker=${lat.toFixed(6)}%2C${lon.toFixed(6)}`;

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
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <MapPin size={15} className="text-zinc-900 shrink-0" />
            <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-900 truncate">
              Mappa B/N · {mapLabel}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(19, z + 1))}
              title="Ingrandisci mappa"
              className="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white p-1.5 text-zinc-700 hover:bg-zinc-100"
            >
              <Plus size={12} />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(12, z - 1))}
              title="Riduci zoom mappa"
              className="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white p-1.5 text-zinc-700 hover:bg-zinc-100"
            >
              <Minus size={12} />
            </button>
            <button
              type="button"
              onClick={() => void cercaSuggerimentiIndirizzo(indirizzo)}
              disabled={loadingMap}
              title="Cerca subito l'indirizzo, centra la mappa e aggiorna tessuto PRG / NTA"
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
            >
              <RefreshCw size={12} className={loadingMap ? 'animate-spin' : ''} />
              <span>Cerca &amp; centra</span>
            </button>
            <a
              href={FORMAPS_URL}
              target="_blank"
              rel="noreferrer"
              title="Apri ForMaps in una nuova scheda"
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100"
            >
              <span>ForMaps</span>
              <ExternalLink size={11} />
            </a>
          </div>
        </div>

        <div className="relative h-64 w-full rounded-xl border border-zinc-300 bg-zinc-200 overflow-hidden">
          <iframe
            title="Mappa in bianco e nero localizzazione commessa"
            src={osmEmbedUrl}
            className="h-full w-full border-0 grayscale contrast-125"
            loading="lazy"
          />
          <div className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-zinc-950/90 px-2.5 py-1 text-[10px] font-mono text-zinc-100">
            B/N · Lat {lat.toFixed(5)} · Lon {lon.toFixed(5)} · Zoom {zoom}x
          </div>
        </div>

        <div className="rounded-xl bg-zinc-50 border border-zinc-200 px-3.5 py-2.5 text-xs text-zinc-700 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles size={14} className="text-zinc-800 shrink-0" />
            <span className="truncate font-medium">{riferimentoNorma}</span>
          </div>
          <span className="text-[11px] font-mono text-zinc-500 shrink-0">{municipio}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs pt-1">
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

          <div className="md:col-span-8 relative">
            <label className="block font-semibold text-zinc-700 mb-1">
              Indirizzo Completo (ricerca e suggerimenti)
            </label>
            <div className="relative">
              <input
                type="text"
                value={indirizzo}
                onFocus={() => setMostraSuggerimenti(true)}
                onChange={(e) => {
                  setIndirizzo(e.target.value);
                  setMostraSuggerimenti(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void cercaSuggerimentiIndirizzo(indirizzo);
                    setMostraSuggerimenti(true);
                  }
                }}
                placeholder="Digita via e civico a Roma..."
                className="w-full rounded-lg border border-zinc-300 pl-3 pr-8 py-2 text-zinc-950 focus:outline-none focus:border-zinc-950"
              />
              <Search
                size={14}
                className="text-zinc-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
            </div>

            {mostraSuggerimenti && suggerimenti.length > 0 && (
              <div className="absolute z-20 mt-1 w-full rounded-xl border border-zinc-300 bg-white shadow-lg overflow-hidden">
                {suggerimenti.map((item) => (
                  <button
                    key={String(item.place_id)}
                    type="button"
                    onClick={() => selezionaSuggerimento(item)}
                    className="w-full text-left px-3 py-2 text-xs text-zinc-800 hover:bg-zinc-100 border-b last:border-b-0 border-zinc-100 flex items-start gap-2"
                  >
                    <MapPin size={13} className="text-zinc-500 shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{item.display_name}</span>
                  </button>
                ))}
              </div>
            )}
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
              Tessuto / Sistema PRG Roma (auto da localizzazione)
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