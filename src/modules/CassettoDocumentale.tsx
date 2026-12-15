import { useEffect, useRef, useState } from 'react';
import {
  FolderArchive,
  Upload,
  FileText,
  Trash2,
  Download,
  Eye,
  Tag,
  Search,
  Link2,
  ScanText,
  Sparkles,
  Calculator,
} from 'lucide-react';
import { useAttiva, useStore } from '@/lib/store';
import { normalizzaVoceComputo, type VoceComputo } from '@/lib/normalizers';

export type CategoriaDocumento =
  | 'Catasto & Planimetrie'
  | 'Stato Legittimo & Titoli'
  | 'Elaborati Grafici (DWG/PDF)'
  | 'Verifiche RAI & Impianti'
  | 'Computo & Preventivi'
  | 'Pratica SUET & Asseverazioni'
  | 'Altro';

interface DocumentoArchivio {
  id: string;
  nome: string;
  categoria: CategoriaDocumento;
  dimensione: number;
  tipoMime: string;
  dataCaricamento: string;
  note: string;
  dataUrl?: string;
  collegamento?: string;
}

interface VanoImportato {
  id: string;
  nome: string;
  destinazione: string;
  superficie: number;
  superficieMq: number;
  altezza: number;
  altezzaMedia: number;
  superfFinestrata: number;
  vmc: boolean;
  piano: string;
}

const VANI_TIPO_COMPLETI: VanoImportato[] = [
  {
    id: 'vano-tipo-01',
    nome: 'Soggiorno / Pranzo',
    destinazione: 'Soggiorno',
    superficie: 24.5,
    superficieMq: 24.5,
    altezza: 3.0,
    altezzaMedia: 3.0,
    superfFinestrata: 3.6,
    vmc: false,
    piano: 'P2',
  },
  {
    id: 'vano-tipo-02',
    nome: 'Cucina Abitabile',
    destinazione: 'Cucina',
    superficie: 11.2,
    superficieMq: 11.2,
    altezza: 3.0,
    altezzaMedia: 3.0,
    superfFinestrata: 1.8,
    vmc: false,
    piano: 'P2',
  },
  {
    id: 'vano-tipo-03',
    nome: 'Camera Matrimoniale',
    destinazione: 'Camera doppia',
    superficie: 15.8,
    superficieMq: 15.8,
    altezza: 3.0,
    altezzaMedia: 3.0,
    superfFinestrata: 2.2,
    vmc: false,
    piano: 'P2',
  },
  {
    id: 'vano-tipo-04',
    nome: 'Camera Singola',
    destinazione: 'Camera singola',
    superficie: 10.4,
    superficieMq: 10.4,
    altezza: 3.0,
    altezzaMedia: 3.0,
    superfFinestrata: 1.5,
    vmc: false,
    piano: 'P2',
  },
  {
    id: 'vano-tipo-05',
    nome: 'Bagno Principale',
    destinazione: 'Bagno',
    superficie: 5.6,
    superficieMq: 5.6,
    altezza: 2.7,
    altezzaMedia: 2.7,
    superfFinestrata: 0.9,
    vmc: false,
    piano: 'P2',
  },
  {
    id: 'vano-tipo-06',
    nome: 'Bagno Cieco (con VMC)',
    destinazione: 'Bagno cieco',
    superficie: 4.2,
    superficieMq: 4.2,
    altezza: 2.4,
    altezzaMedia: 2.4,
    superfFinestrata: 0,
    vmc: true,
    piano: 'P2',
  },
  {
    id: 'vano-tipo-07',
    nome: 'Disimpegno / Ingresso',
    destinazione: 'Disimpegno',
    superficie: 6.3,
    superficieMq: 6.3,
    altezza: 2.7,
    altezzaMedia: 2.7,
    superfFinestrata: 0,
    vmc: false,
    piano: 'P2',
  },
];

const VOCI_COMPUTO_TIPO_LAZIO = [
  {
    codice: 'A 1.02.14.a',
    categoria: 'Demolizioni e Rimozioni',
    descrizione:
      'Demolizione di tramezzi in laterizio forato o tavelloni, spessore fino a 12 cm, compreso carico e trasporto a discarica autorizzata (FIR)',
    um: 'm²',
    quantita: 28.5,
    prezzoUnitario: 18.4,
  },
  {
    codice: 'A 1.03.05.b',
    categoria: 'Demolizioni e Rimozioni',
    descrizione:
      'Rimozione di pavimenti e rivestimenti in ceramica o marmette, compreso sottofondo di allettamento fino a 5 cm',
    um: 'm²',
    quantita: 78.0,
    prezzoUnitario: 22.1,
  },
  {
    codice: 'A 4.02.10.a',
    categoria: 'Murature e Divisori',
    descrizione:
      'Parete divisoria in cartongesso a doppia lastra per lato su orditura metallica zincata da 75 mm con materassino isolante in lana minerale',
    um: 'm²',
    quantita: 34.0,
    prezzoUnitario: 64.5,
  },
  {
    codice: 'A 13.01.08.c',
    categoria: 'Pavimenti e Rivestimenti',
    descrizione:
      'Fornitura e posa in opera di pavimento in gres porcellanato rettificato prima scelta, incluso collante cementizio migliorato e stuccatura fughe',
    um: 'm²',
    quantita: 78.0,
    prezzoUnitario: 58.0,
  },
  {
    codice: 'E 2.01.12.a',
    categoria: 'Impianto Elettrico (CEI 64-8)',
    descrizione:
      'Punto luce o presa FM incassato completo di tubazione corrugata, conduttori N07V-K, scatola portafrutto e frutto serie civile',
    um: 'cad',
    quantita: 42.0,
    prezzoUnitario: 68.0,
  },
  {
    codice: 'I 3.02.04.b',
    categoria: 'Impianto Idrico-Sanitario & VMC',
    descrizione:
      'Punto acqua carico e scarico per apparecchio sanitario eseguito con tubazione multistrato coibentata, raccordi a pressare e prove di tenuta',
    um: 'cad',
    quantita: 9.0,
    prezzoUnitario: 245.0,
  },
  {
    codice: 'I 5.04.02.a',
    categoria: 'Impianto Idrico-Sanitario & VMC',
    descrizione:
      'Fornitura e posa di aspiratore elicoidale temporizzato / VMC puntuale per bagno cieco completo di condotta di espulsione e griglia esterna',
    um: 'cad',
    quantita: 1.0,
    prezzoUnitario: 390.0,
  },
  {
    codice: 'A 16.01.03.a',
    categoria: 'Tinteggiature e Finiture',
    descrizione:
      'Rasatura a gesso su intonaci civili e tinteggiatura a due mani con idropittura lavabile traspirante su pareti e soffitti',
    um: 'm²',
    quantita: 245.0,
    prezzoUnitario: 14.8,
  },
];

const CATEGORIE: CategoriaDocumento[] = [
  'Catasto & Planimetrie',
  'Stato Legittimo & Titoli',
  'Elaborati Grafici (DWG/PDF)',
  'Verifiche RAI & Impianti',
  'Computo & Preventivi',
  'Pratica SUET & Asseverazioni',
  'Altro',
];

const DOCUMENTI_INIZIALI: DocumentoArchivio[] = [
  {
    id: 'doc-init-1',
    nome: 'Visura_Catastale_Storica.pdf',
    categoria: 'Catasto & Planimetrie',
    dimensione: 248320,
    tipoMime: 'application/pdf',
    dataCaricamento: '2026-11-20',
    note: 'Visura storica per immobile — controllo intestatari e dati censuari',
    collegamento: 'Collegato a Due Diligence & Commessa',
  },
  {
    id: 'doc-init-2',
    nome: 'Planimetria_Catastale_Rassegna.pdf',
    categoria: 'Catasto & Planimetrie',
    dimensione: 412600,
    tipoMime: 'application/pdf',
    dataCaricamento: '2026-11-20',
    note: 'Planimetria depositata in atti — riscontro stato legittimo',
    collegamento: 'Collegato a Audit & RAI / Abachi / Computo',
  },
];

function loadDocsForCommessa(commessaId: string): DocumentoArchivio[] {
  try {
    const raw = window.localStorage.getItem(`my-archinext-docs-${commessaId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback
  }
  return DOCUMENTI_INIZIALI;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function parseNum(val: unknown, fallback = 0): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;
  const cleaned = String(val ?? '')
    .replace(/€/g, '')
    .replace(/\s+/g, '')
    .replace(/\.(?=\d{3}(?:,|$))/g, '')
    .replace(',', '.')
    .trim();
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function parseBool(val: unknown): boolean {
  const s = String(val ?? '').trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'si' || s === 'sì' || s === 'yes';
}

function parseCsvEstrattore(testo: string): {
  vani: VanoImportato[];
  voci: VoceComputo[];
} {
  const righe = testo
    .split(/\r?\n/)
    .map((r) => r.trim())
    .filter(Boolean);
  if (righe.length < 2) return { vani: [], voci: [] };

  const delim = righe[0].includes(';') ? ';' : ',';
  const headers = righe[0]
    .split(delim)
    .map((h) => h.trim().toLowerCase().replace(/^"|"$/g, ''));

  const isComputo = headers.some((h) =>
    [
      'prezzo',
      'prezzounitario',
      'prezzo_unitario',
      'importo',
      'tariffa',
      'articolo',
      'lavorazione',
      'descrizione',
      'quantita',
      'qta',
    ].includes(h)
  );

  if (isComputo) {
    const idxCod = headers.findIndex((h) =>
      ['codice', 'articolo', 'tariffa', 'cod', 'voce'].includes(h)
    );
    const idxCat = headers.findIndex((h) =>
      ['categoria', 'capitolo', 'wbs', 'gruppo'].includes(h)
    );
    const idxDesc = headers.findIndex((h) =>
      ['descrizione', 'lavorazione', 'oggetto', 'voce_descrizione'].includes(h)
    );
    const idxUm = headers.findIndex((h) =>
      ['um', 'u.m.', 'unita', 'unita_misura', 'misura'].includes(h)
    );
    const idxQta = headers.findIndex((h) =>
      ['quantita', 'qta', 'quantità', 'q.ta'].includes(h)
    );
    const idxPrezzo = headers.findIndex((h) =>
      ['prezzounitario', 'prezzo_unitario', 'prezzo', 'pu', 'costo'].includes(h)
    );

    const vociEstratte: VoceComputo[] = [];
    for (let i = 1; i < righe.length; i++) {
      const celle = righe[i].split(delim).map((c) => c.trim().replace(/^"|"$/g, ''));
      if (celle.every((c) => !c)) continue;

      const descrizione =
        (idxDesc >= 0 ? celle[idxDesc] : celle[1] || celle[0]) || `Voce computo ${i}`;
      const quantita = parseNum(idxQta >= 0 ? celle[idxQta] : celle[3], 1);
      const prezzoUnitario = parseNum(idxPrezzo >= 0 ? celle[idxPrezzo] : celle[4], 0);
      if (!descrizione && prezzoUnitario <= 0) continue;

      vociEstratte.push(
        normalizzaVoceComputo({
          id: `voce-csv-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          codice:
            (idxCod >= 0 ? celle[idxCod] : celle[0]) || `LAZ.${String(i).padStart(3, '0')}`,
          categoria: (idxCat >= 0 ? celle[idxCat] : '') || 'Opere Edili',
          descrizione,
          um: (idxUm >= 0 ? celle[idxUm] : '') || 'a corpo',
          quantita,
          prezzoUnitario,
        })
      );
    }
    return { vani: [], voci: vociEstratte };
  }

  const idxNome = headers.findIndex((h) =>
    ['nome', 'vano', 'locale', 'ambiente', 'denominazione'].includes(h)
  );
  const idxDest = headers.findIndex((h) =>
    ['destinazione', 'uso', 'tipologia', 'categoria'].includes(h)
  );
  const idxSup = headers.findIndex((h) =>
    ['superficie', 'sup', 'mq', 'area', 'superficie_mq'].includes(h)
  );
  const idxAlt = headers.findIndex((h) =>
    ['altezza', 'alt', 'h', 'h_media', 'altezza_media'].includes(h)
  );
  const idxFin = headers.findIndex((h) =>
    ['superffinestrata', 'finestrata', 'sup_fin', 'finestre', 'rai', 'sup_finestrata'].includes(h)
  );
  const idxVmc = headers.findIndex((h) => ['vmc', 'ventilazione', 'areazione'].includes(h));
  const idxPiano = headers.findIndex((h) => ['piano', 'livello'].includes(h));

  const vaniEstratti: VanoImportato[] = [];
  for (let i = 1; i < righe.length; i++) {
    const celle = righe[i].split(delim).map((c) => c.trim().replace(/^"|"$/g, ''));
    if (celle.every((c) => !c)) continue;

    const nome = (idxNome >= 0 ? celle[idxNome] : celle[0]) || `Vano ${i}`;
    const superficie = parseNum(idxSup >= 0 ? celle[idxSup] : celle[2], 0);
    if (!nome && superficie <= 0) continue;

    const altezza = parseNum(idxAlt >= 0 ? celle[idxAlt] : '', 2.7);

    vaniEstratti.push({
      id: `vano-csv-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      nome,
      destinazione: (idxDest >= 0 ? celle[idxDest] : '') || 'Locale residenziale',
      superficie,
      superficieMq: superficie,
      altezza,
      altezzaMedia: altezza,
      superfFinestrata: parseNum(idxFin >= 0 ? celle[idxFin] : '', 0),
      vmc: idxVmc >= 0 ? parseBool(celle[idxVmc]) : false,
      piano: (idxPiano >= 0 ? celle[idxPiano] : '') || 'P1',
    });
  }
  return { vani: vaniEstratti, voci: [] };
}

async function docToFile(doc: DocumentoArchivio): Promise<File | null> {
  if (!doc.dataUrl) return null;
  try {
    const res = await fetch(doc.dataUrl);
    const blob = await res.blob();
    return new File([blob], doc.nome, {
      type: doc.tipoMime || blob.type || 'application/octet-stream',
    });
  } catch {
    return null;
  }
}

export function CassettoDocumentale() {
  const attivaHook = (useAttiva?.() ?? {}) as { commessa?: any; commessaAttiva?: any };
  const commessa = attivaHook.commessa ?? attivaHook.commessaAttiva ?? null;

  const importaDaDocumento = useStore((s: any) => s?.importaDaDocumento);
  const commessaId = commessa?.id ?? 'default';

  const [documenti, setDocumenti] = useState<DocumentoArchivio[]>(() =>
    loadDocsForCommessa(commessaId)
  );
  const [categoriaSelezionata, setCategoriaSelezionata] =
    useState<CategoriaDocumento>('Catasto & Planimetrie');
  const [filtroCategoria, setFiltroCategoria] = useState<string>('TUTTE');
  const [ricerca, setRicerca] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [erroreStorage, setErroreStorage] = useState<string | null>(null);
  const [esitoCollegamento, setEsitoCollegamento] = useState<string | null>(null);
  const [estrazioneInCorsoId, setEstrazioneInCorsoId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDocumenti(loadDocsForCommessa(commessaId));
    setErroreStorage(null);
    setEsitoCollegamento(null);
  }, [commessaId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `my-archinext-docs-${commessaId}`,
        JSON.stringify(documenti)
      );
      setErroreStorage(null);
    } catch {
      setErroreStorage(
        'Spazio locale browser pieno: i file più pesanti restano disponibili in questa sessione.'
      );
    }
  }, [commessaId, documenti]);

  if (!commessa) {
    return <div className="p-10 text-zinc-600">Nessuna commessa attiva.</div>;
  }

  const salvaVaniNelloStore = (nuoviVani: VanoImportato[], etichettaFonte: string) => {
    useStore.setState((prev: any) => {
      const precedenti = Array.isArray(prev?.vani?.[commessa.id]) ? prev.vani[commessa.id] : [];
      return {
        ...prev,
        vani: {
          ...(prev?.vani ?? {}),
          [commessa.id]: [...precedenti, ...nuoviVani],
        },
      };
    });
    return `Importati ${nuoviVani.length} vani da ${etichettaFonte} in Audit & Abachi`;
  };

  const salvaVociComputoNelloStore = (nuoveVoci: VoceComputo[], etichettaFonte: string) => {
    useStore.setState((prev: any) => {
      const precedentiMap = Array.isArray(prev?.voci?.[commessa.id]) ? prev.voci[commessa.id] : [];
      const tutteVoci = [...precedentiMap, ...nuoveVoci];

      const commesseAggiornate = Array.isArray(prev?.commesse)
        ? prev.commesse.map((c: any) =>
            c.id === commessa.id
              ? {
                  ...c,
                  vociComputo: [
                    ...(Array.isArray(c.vociComputo) ? c.vociComputo : []),
                    ...nuoveVoci,
                  ],
                }
              : c
          )
        : prev?.commesse;

      const commessaAttivaAggiornata =
        prev?.commessaAttiva?.id === commessa.id
          ? {
              ...prev.commessaAttiva,
              vociComputo: [
                ...(Array.isArray(prev.commessaAttiva.vociComputo)
                  ? prev.commessaAttiva.vociComputo
                  : []),
                ...nuoveVoci,
              ],
            }
          : prev?.commessaAttiva;

      return {
        ...prev,
        voci: {
          ...(prev?.voci ?? {}),
          [commessa.id]: tutteVoci,
        },
        commesse: commesseAggiornate,
        commessaAttiva: commessaAttivaAggiornata,
      };
    });
    return `Collegate ${nuoveVoci.length} voci di computo da ${etichettaFonte} al Quadro Economico`;
  };

  const handleCaricaVaniTipo = () => {
    const vaniConIdUnico = VANI_TIPO_COMPLETI.map((v, idx) => ({
      ...v,
      id: `${v.id}-${Date.now()}-${idx}`,
    }));
    const msg = salvaVaniNelloStore(vaniConIdUnico, 'modello tipo vani');
    setEsitoCollegamento(msg);
  };

  const handleCaricaComputoTipo = () => {
    const vociNormalizzate = VOCI_COMPUTO_TIPO_LAZIO.map((v, idx) =>
      normalizzaVoceComputo({
        ...v,
        id: `voce-lazio-${Date.now()}-${idx}`,
      })
    );
    const msg = salvaVociComputoNelloStore(vociNormalizzate, 'Prezzario Lazio tipo');
    setEsitoCollegamento(msg);
  };

  const eseguiEstrazioneSuFile = async (
    file: File,
    categoria: CategoriaDocumento
  ): Promise<string> => {
    if (typeof importaDaDocumento === 'function') {
      try {
        const res = await importaDaDocumento(file, {
          commessaId: commessa.id,
          categoria,
          modalita: 'unisci',
        });
        if (res?.riepilogo) return res.riepilogo;
      } catch {
        // Fallback locale su CSV
      }
    }

    const lower = file.name.toLowerCase();
    if (
      lower.endsWith('.csv') ||
      lower.endsWith('.txt') ||
      file.type.includes('csv') ||
      file.type.includes('text/plain')
    ) {
      try {
        const testo = await file.text();
        const { vani, voci } = parseCsvEstrattore(testo);
        const esiti: string[] = [];
        if (vani.length > 0) {
          esiti.push(salvaVaniNelloStore(vani, file.name));
        }
        if (voci.length > 0) {
          esiti.push(salvaVociComputoNelloStore(voci, file.name));
        }
        if (esiti.length > 0) return esiti.join(' · ');
        return 'CSV archiviato nel fascicolo (nessuna riga vani o computo valida trovata)';
      } catch {
        return 'CSV archiviato nel fascicolo della commessa';
      }
    }

    return 'Archiviato nel fascicolo della commessa';
  };

  const processFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    Array.from(fileList).forEach((file) => {
      void (async () => {
        const collegamentoText = await eseguiEstrazioneSuFile(file, categoriaSelezionata);
        setEsitoCollegamento(`${file.name}: ${collegamentoText}`);

        const reader = new FileReader();
        reader.onload = () => {
          const result = typeof reader.result === 'string' ? reader.result : undefined;
          const safeDataUrl = file.size <= 2.5 * 1024 * 1024 ? result : undefined;

          const nuovoDoc: DocumentoArchivio = {
            id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            nome: file.name,
            categoria: categoriaSelezionata,
            dimensione: file.size,
            tipoMime: file.type || 'application/octet-stream',
            dataCaricamento: new Date().toISOString().slice(0, 10),
            note:
              file.size > 2.5 * 1024 * 1024
                ? 'File > 2,5 MB: indicizzato nel fascicolo (ricaricare per download diretto)'
                : '',
            dataUrl: safeDataUrl,
            collegamento: collegamentoText,
          };

          setDocumenti((prev) => [nuovoDoc, ...prev]);
        };
        reader.readAsDataURL(file);
      })();
    });
  };

  const handleEstraiDocumentoEsistente = async (doc: DocumentoArchivio) => {
    setEstrazioneInCorsoId(doc.id);
    try {
      const file = await docToFile(doc);
      if (!file) {
        const msg =
          'Contenuto file non disponibile in memoria: ricarica il file per estrarre i dati.';
        setEsitoCollegamento(`${doc.nome}: ${msg}`);
        return;
      }
      const esito = await eseguiEstrazioneSuFile(file, doc.categoria);
      setEsitoCollegamento(`${doc.nome}: ${esito}`);
      setDocumenti((prev) =>
        prev.map((item) => (item.id === doc.id ? { ...item, collegamento: esito } : item))
      );
    } finally {
      setEstrazioneInCorsoId(null);
    }
  };

  const aggiornaDoc = (id: string, patch: Partial<DocumentoArchivio>) => {
    setDocumenti((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const rimuoviDoc = (id: string) => {
    setDocumenti((prev) => prev.filter((d) => d.id !== id));
  };

  const documentiFiltrati = documenti.filter((d) => {
    const matchCat = filtroCategoria === 'TUTTE' || d.categoria === filtroCategoria;
    const q = ricerca.trim().toLowerCase();
    const matchText =
      !q ||
      d.nome.toLowerCase().includes(q) ||
      d.note.toLowerCase().includes(q) ||
      d.categoria.toLowerCase().includes(q) ||
      (d.collegamento ?? '').toLowerCase().includes(q);
    return matchCat && matchText;
  });

  const codiceCommessa = commessa.codice ?? commessa.codiceCommessa ?? '';

  return (
    <div className="space-y-4">
      <header className="bg-white rounded-xl border border-zinc-300 p-4 sm:p-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-500">
            <FolderArchive size={14} className="text-zinc-800" />
            <span>ARCHIVIO · FASCICOLO DIGITALE &amp; IMPORT CSV</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950 mt-1">
            Cassetto Documentale Commessa
          </h1>
          <p className="text-xs sm:text-sm text-zinc-700 mt-0.5">
            Fascicolo digitale collegato ad Audit &amp; RAI, Abachi e Computo · Commessa{' '}
            <strong className="text-zinc-950">{codiceCommessa}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCaricaVaniTipo}
            title="Popola subito la commessa con 7 vani residenziali tipo per testare RAI e Abachi"
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors"
          >
            <Sparkles size={13} />
            <span>Carica Vani Tipo</span>
          </button>
          <button
            type="button"
            onClick={handleCaricaComputoTipo}
            title="Carica 8 voci di computo tipo del Prezzario Lazio collegate alla commessa"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 transition-colors"
          >
            <Calculator size={13} />
            <span>Carica Computo Tipo</span>
          </button>
          <span className="text-xs font-mono px-2.5 py-1.5 rounded-lg bg-zinc-100 border border-zinc-300 text-zinc-900 font-semibold">
            {documenti.length} documenti
          </span>
        </div>
      </header>

      <section className="rounded-xl bg-white border border-zinc-300 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Upload size={15} className="text-zinc-800" />
            <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-900">
              Carica Documenti nel Fascicolo
            </h2>
          </div>

          <label className="inline-flex items-center gap-2 text-xs">
            <span className="font-semibold text-zinc-700">Categoria destinazione:</span>
            <select
              value={categoriaSelezionata}
              onChange={(e) =>
                setCategoriaSelezionata(e.target.value as CategoriaDocumento)
              }
              className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-zinc-950 focus:outline-none focus:border-zinc-950"
            >
              {CATEGORIE.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            processFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          title="Clicca per selezionare uno o più file (CSV vani, CSV computo, PDF, DWG) o trascinali qui"
          className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
            isDragging
              ? 'border-zinc-950 bg-zinc-100'
              : 'border-zinc-300 bg-zinc-50 hover:border-zinc-950 hover:bg-zinc-100/70'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              processFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <FolderArchive size={24} className="mx-auto text-zinc-700 mb-2" />
          <p className="text-xs font-semibold text-zinc-950">
            Trascina qui i file della commessa oppure clicca per selezionarli
          </p>
          <p className="text-[11px] text-zinc-600 mt-1 font-mono">
            CSV Vani, CSV Computo, PDF, DWG, DXF, XLSX, DOCX, JSON · Sincronizzati con{' '}
            {codiceCommessa}
          </p>
        </div>

        {esitoCollegamento && (
          <p className="text-xs font-mono text-emerald-900 bg-emerald-50 border border-emerald-300 rounded-lg px-3 py-2">
            {esitoCollegamento}
          </p>
        )}

        {erroreStorage && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-300 rounded-lg px-3 py-2">
            {erroreStorage}
          </p>
        )}
      </section>

      <section className="rounded-xl bg-white border border-zinc-300 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-200 pb-3">
          <div className="relative flex-1">
            <Search
              size={14}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
            />
            <input
              type="text"
              value={ricerca}
              onChange={(e) => setRicerca(e.target.value)}
              placeholder="Cerca per nome file, nota o categoria..."
              className="w-full rounded-lg border border-zinc-300 bg-white pl-8 pr-3 py-1.5 text-xs text-zinc-950 focus:outline-none focus:border-zinc-950"
            />
          </div>

          <select
            value={filtroCategoria}
            onChange={(e) => setFiltroCategoria(e.target.value)}
            title="Filtra i documenti del fascicolo per categoria"
            className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-950 focus:outline-none focus:border-zinc-950"
          >
            <option value="TUTTE">Tutte le categorie ({documenti.length})</option>
            {CATEGORIE.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {documentiFiltrati.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500">
            Nessun documento trovato per i filtri selezionati.
          </div>
        ) : (
          <div className="divide-y divide-zinc-200">
            {documentiFiltrati.map((doc) => {
              const isExtracting = estrazioneInCorsoId === doc.id;
              return (
                <div
                  key={doc.id}
                  className="py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <FileText size={16} className="text-zinc-700 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-zinc-950 truncate">
                          {doc.nome}
                        </span>
                        <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
                          {formatBytes(doc.dimensione)} · {doc.dataCaricamento}
                        </span>
                      </div>

                      {doc.collegamento && (
                        <div className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-800">
                          <Link2 size={11} />
                          <span>{doc.collegamento}</span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded bg-zinc-100 border border-zinc-300 px-1.5 py-0.5 text-[10px] font-mono text-zinc-800">
                          <Tag size={10} />
                          <select
                            value={doc.categoria}
                            onChange={(e) =>
                              aggiornaDoc(doc.id, {
                                categoria: e.target.value as CategoriaDocumento,
                              })
                            }
                            className="bg-transparent focus:outline-none"
                          >
                            {CATEGORIE.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </span>

                        <input
                          type="text"
                          value={doc.note}
                          onChange={(e) => aggiornaDoc(doc.id, { note: e.target.value })}
                          placeholder="Aggiungi nota / protocollo..."
                          className="flex-1 min-w-[180px] bg-transparent text-[11px] text-zinc-700 placeholder:text-zinc-400 focus:bg-zinc-50 focus:outline-none rounded px-1"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                    {doc.dataUrl && (
                      <>
                        <button
                          type="button"
                          disabled={isExtracting}
                          onClick={() => void handleEstraiDocumentoEsistente(doc)}
                          title="Estrai nuovamente vani o voci di computo dal file salvato"
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-600 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50 transition-colors"
                        >
                          <ScanText size={12} />
                          <span>{isExtracting ? 'Lettura...' : 'Leggi in Audit / Computo'}</span>
                        </button>
                        <a
                          href={doc.dataUrl}
                          target="_blank"
                          rel="noreferrer"
                          title="Apri un'anteprima del file in una nuova scheda"
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-900 hover:border-zinc-950"
                        >
                          <Eye size={12} />
                          <span>Apri</span>
                        </a>
                        <a
                          href={doc.dataUrl}
                          download={doc.nome}
                          title="Scarica una copia locale di questo file"
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-900 hover:border-zinc-950"
                        >
                          <Download size={12} />
                          <span>Scarica</span>
                        </a>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => rimuoviDoc(doc.id)}
                      title="Elimina questo documento dal fascicolo della commessa"
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}