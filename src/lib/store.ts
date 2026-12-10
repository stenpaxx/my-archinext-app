import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Commessa {
  id: string;
  codice: string;
  titolo: string;
  indirizzo?: string;
  municipio?: string;
  tipologia?: string;
  foglio?: string;
  particella?: string;
  subalterno?: string;
  categoriaCatastale?: string;
  tessutoPRG?: string;
  cartaQualita?: boolean;
  vincoloSoprintendenza?: boolean;
  dettagliProcedimento?: Record<string, string>;
}

export interface Vano {
  id: string;
  nome: string;
  destinazione: string;
  superficie: number;
  superfFinestrata?: number;
  altezzaMedia: number;
  vmc?: boolean;
}

export interface VoceComputo {
  id: string;
  codice?: string;
  codicePrezzario?: string;
  descrizione: string;
  categoria?: string;
  wbs?: string;
  unitaMisura?: string;
  um?: string;
  quantita: number;
  prezzoUnitario?: number;
  prezzo?: number;
  importo?: number;
  oneriSicurezza?: boolean;
  sicurezza?: boolean;
}

export interface EsitoImportDocumento {
  riepilogo: string;
  vaniEstratti: number;
}

export const EMPTY_VANI: Vano[] = [];
export const EMPTY_VOCI: VoceComputo[] = [];

interface AppState {
  commesse: Commessa[];
  attivaId: string;
  vani: Record<string, Vano[]>;
  voci: Record<string, VoceComputo[]>;
  steps: Record<string, boolean[]>;
  selezionaCommessa: (id: string) => void;
  creaCommessa: (payload: { titolo: string; indirizzo?: string }) => void;
  aggiornaCommessa: (id: string, patch: Partial<Commessa>) => void;
  toggleStep: (commessaId: string, stepIndex: number) => void;
  aggiungiVano: (commessaId: string) => void;
  aggiornaVano: (commessaId: string, vanoId: string, patch: Partial<Vano>) => void;
  eliminaVano: (commessaId: string, vanoId: string) => void;
  setVani: (commessaId: string, vani: Vano[]) => void;
  importaDaDocumento: (
    file: File,
    opts: { commessaId: string; categoria: string; modalita: 'unisci' | 'sostituisci' }
  ) => Promise<EsitoImportDocumento>;
  aggiungiVoce: (commessaId: string) => void;
  aggiornaVoce: (commessaId: string, voceId: string, patch: Partial<VoceComputo>) => void;
  eliminaVoce: (commessaId: string, voceId: string) => void;
  setVoci: (commessaId: string, voci: VoceComputo[]) => void;
}

const INITIAL_COMMESSE: Commessa[] = [
  {
    id: 'comm-2026-001',
    codice: '2026-001',
    titolo: 'Ristrutturazione appartamento Monti',
    indirizzo: 'Via del Boschetto, 72, 00184 Roma RM',
    municipio: 'Municipio I',
    tipologia: 'Manutenzione Straordinaria CILA',
    tessutoPRG: 'T1 — Tessuti di origine medievale',
    cartaQualita: true,
    vincoloSoprintendenza: false,
  },
  {
    id: 'comm-2026-002',
    codice: '2026-002',
    titolo: 'Nuova commessa',
    indirizzo: 'Via del Boschetto, 72, 00184 Roma RM',
    municipio: 'Municipio I',
    tipologia: 'Manutenzione Straordinaria CILA',
    tessutoPRG: 'T1 — Tessuti di origine medievale',
    cartaQualita: false,
    vincoloSoprintendenza: false,
  },
];

function estraiVaniDaTesto(rawText: string, fileName: string): Vano[] {
  const baseTag = fileName.replace(/\.[^.]+$/, '');

  // 1. Formato JSON (array di vani o oggetto con { vani: [...] })
  try {
    const parsed = JSON.parse(rawText) as unknown;
    const rawList = Array.isArray(parsed)
      ? parsed
      : Array.isArray((parsed as { vani?: unknown[] })?.vani)
        ? (parsed as { vani: unknown[] }).vani
        : [];

    if (rawList.length > 0) {
      return rawList
        .map((item, idx) => {
          if (!item || typeof item !== 'object') return null;
          const r = item as Record<string, unknown>;
          const sup = Number(r.superficie ?? r.mq ?? r.area ?? r.superficie_mq) || 0;
          const fin =
            Number(
              r.superfFinestrata ??
                r.finestrata ??
                r.finestre ??
                r.superficie_finestrata_mq
            ) || 0;
          const h = Number(r.altezzaMedia ?? r.altezza ?? r.h ?? r.altezza_m) || 2.7;
          const stato = String(r.stato ?? r.gialliRossi ?? '').trim();
          const nomeBase = String(r.nome ?? r.vano ?? r.locale ?? `Vano ${idx + 1}`);
          const nome = stato ? `${nomeBase} (${stato})` : nomeBase;

          if (sup <= 0 && !r.nome && !r.vano && !r.locale) return null;

          return {
            id: `doc-${Date.now()}-${idx}`,
            nome,
            destinazione: String(r.destinazione ?? r.uso ?? 'Soggiorno / Pranzo'),
            superficie: sup,
            superfFinestrata: fin,
            altezzaMedia: h,
            vmc: Boolean(r.vmc),
          } satisfies Vano;
        })
        .filter((v): v is Vano => v !== null);
    }
  } catch {
    // Non è JSON, prosegue con parsing tabellare / testuale
  }

  // 2. Formato CSV / TSV / righe separate da ; , | o tab
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const vaniCsv: Vano[] = [];
  lines.forEach((line, idx) => {
    const lowerLine = line.toLowerCase();
    if (idx === 0 && (lowerLine.includes('superficie') || lowerLine.includes('mq'))) {
      return;
    }
    const cols = line.split(/[;,|\t]/).map((c) => c.trim());
    if (cols.length >= 2) {
      const sup = parseFloat((cols[1] ?? '').replace(',', '.'));
      if (Number.isFinite(sup) && sup > 0) {
        const h = parseFloat((cols[2] ?? '2.7').replace(',', '.'));
        const fin = parseFloat((cols[3] ?? '0').replace(',', '.'));
        const dest = cols[4] || 'Soggiorno / Pranzo';
        const notaGr = cols[5] ? ` [${cols[5]}]` : '';
        vaniCsv.push({
          id: `csv-${Date.now()}-${idx}`,
          nome: `${cols[0] || `Vano ${idx + 1}`}${notaGr}`,
          destinazione: dest,
          superficie: sup,
          superfFinestrata: Number.isFinite(fin) ? Math.max(0, fin) : 0,
          altezzaMedia: Number.isFinite(h) && h > 0 ? h : 2.7,
          vmc: lowerLine.includes('vmc'),
        });
      }
    }
  });

  if (vaniCsv.length > 0) return vaniCsv;

  // 3. Fallback su DXF o testi con indicazioni di mq / gialli-rossi
  const mqMatches = Array.from(rawText.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:mq|m2|m²)/gi));
  if (mqMatches.length > 0) {
    return mqMatches.slice(0, 20).map((m, idx) => {
      const sup = parseFloat((m[1] ?? '0').replace(',', '.')) || 0;
      const haGiallo = /\b(giallo|gialli|demoliz)\b/i.test(rawText);
      const haRosso = /\b(rosso|rossi|costruz|nuovo)\b/i.test(rawText);
      const tagGr =
        haGiallo && haRosso
          ? 'Gialli/Rossi'
          : haGiallo
            ? 'Gialli'
            : haRosso
              ? 'Rossi'
              : baseTag;
      return {
        id: `dxf-${Date.now()}-${idx}`,
        nome: `Ambiente ${idx + 1} (${tagGr})`,
        destinazione: 'Soggiorno / Pranzo',
        superficie: sup,
        superfFinestrata: 0,
        altezzaMedia: 2.7,
        vmc: false,
      };
    });
  }

  return [];
}

export const useStore = create<AppState>()(
  persist(
    (set) => ({
      commesse: INITIAL_COMMESSE,
      attivaId: INITIAL_COMMESSE[0].id,
      vani: {},
      voci: {},
      steps: {},

      selezionaCommessa: (id) => set({ attivaId: id }),

      creaCommessa: ({ titolo, indirizzo }) =>
        set((state) => {
          const nextNum = state.commesse.length + 1;
          const codice = `2026-${String(nextNum).padStart(3, '0')}`;
          const id = `comm-${codice}-${Date.now()}`;
          const nuova: Commessa = {
            id,
            codice,
            titolo,
            indirizzo: indirizzo ?? 'Via del Boschetto, 72, 00184 Roma RM',
            municipio: 'Municipio I',
            tipologia: 'Manutenzione Straordinaria CILA',
            tessutoPRG: 'T1 — Tessuti di origine medievale',
            cartaQualita: false,
            vincoloSoprintendenza: false,
          };
          return {
            commesse: [...state.commesse, nuova],
            attivaId: id,
          };
        }),

      aggiornaCommessa: (id, patch) =>
        set((state) => ({
          commesse: state.commesse.map((c) => {
            if (c.id !== id) return c;
            const nuovoCodice =
              patch.codice !== undefined ? patch.codice.trim() || c.codice : c.codice;
            return {
              ...c,
              ...patch,
              codice: nuovoCodice,
              titolo: patch.titolo !== undefined ? patch.titolo : c.titolo,
              indirizzo: patch.indirizzo !== undefined ? patch.indirizzo : c.indirizzo,
            };
          }),
        })),

      toggleStep: (commessaId, stepIndex) =>
        set((state) => {
          const current = state.steps[commessaId] ?? [false, false, false, false, false, false];
          const updated = [...current];
          updated[stepIndex] = !updated[stepIndex];
          return {
            steps: {
              ...state.steps,
              [commessaId]: updated,
            },
          };
        }),

      aggiungiVano: (commessaId) =>
        set((state) => {
          const list = state.vani[commessaId] ?? [];
          const nuovo: Vano = {
            id: `vano-${Date.now()}-${list.length + 1}`,
            nome: `Vano ${list.length + 1}`,
            destinazione: 'Soggiorno / Pranzo',
            superficie: 0,
            superfFinestrata: 0,
            altezzaMedia: 2.7,
            vmc: false,
          };
          return {
            vani: {
              ...state.vani,
              [commessaId]: [...list, nuovo],
            },
          };
        }),

      aggiornaVano: (commessaId, vanoId, patch) =>
        set((state) => {
          const list = state.vani[commessaId] ?? [];
          return {
            vani: {
              ...state.vani,
              [commessaId]: list.map((v) => (v.id === vanoId ? { ...v, ...patch } : v)),
            },
          };
        }),

      eliminaVano: (commessaId, vanoId) =>
        set((state) => {
          const list = state.vani[commessaId] ?? [];
          return {
            vani: {
              ...state.vani,
              [commessaId]: list.filter((v) => v.id !== vanoId),
            },
          };
        }),

      setVani: (commessaId, vani) =>
        set((state) => ({
          vani: {
            ...state.vani,
            [commessaId]: vani,
          },
        })),

      importaDaDocumento: async (file, { commessaId, modalita }) => {
        const lower = file.name.toLowerCase();
        const isTextLike =
          lower.endsWith('.json') ||
          lower.endsWith('.csv') ||
          lower.endsWith('.tsv') ||
          lower.endsWith('.txt') ||
          lower.endsWith('.dxf');

        let estratti: Vano[] = [];
        if (isTextLike) {
          const rawText = await file.text();
          estratti = estraiVaniDaTesto(rawText, file.name);
        }

        if (estratti.length > 0) {
          set((state) => {
            const attuali = state.vani[commessaId] ?? [];
            const prossimi = modalita === 'sostituisci' ? estratti : [...attuali, ...estratti];
            return {
              vani: {
                ...state.vani,
                [commessaId]: prossimi,
              },
            };
          });
          return {
            riepilogo: `Caricati ${estratti.length} vani in Audit & RAI e Abachi`,
            vaniEstratti: estratti.length,
          };
        }

        return {
          riepilogo: 'File archiviato nel fascicolo (nessun dato tabellare/testuale rilevato)',
          vaniEstratti: 0,
        };
      },

      aggiungiVoce: (commessaId) =>
        set((state) => {
          const list = state.voci[commessaId] ?? [];
          const nuova: VoceComputo = {
            id: `voce-${Date.now()}-${list.length + 1}`,
            codice: '',
            descrizione: '',
            categoria: 'Opere edili',
            unitaMisura: 'mq',
            um: 'mq',
            quantita: 1,
            prezzoUnitario: 0,
            importo: 0,
            oneriSicurezza: false,
          };
          return {
            voci: {
              ...state.voci,
              [commessaId]: [...list, nuova],
            },
          };
        }),

      aggiornaVoce: (commessaId, voceId, patch) =>
        set((state) => {
          const list = state.voci[commessaId] ?? [];
          return {
            voci: {
              ...state.voci,
              [commessaId]: list.map((v) => {
                if (v.id !== voceId) return v;
                const merged = { ...v, ...patch };
                const q = Number(merged.quantita) || 0;
                const p = Number(merged.prezzoUnitario ?? merged.prezzo) || 0;
                return {
                  ...merged,
                  um: merged.um || merged.unitaMisura || 'mq',
                  unitaMisura: merged.unitaMisura || merged.um || 'mq',
                  importo: Number((q * p).toFixed(2)),
                };
              }),
            },
          };
        }),

      eliminaVoce: (commessaId, voceId) =>
        set((state) => {
          const list = state.voci[commessaId] ?? [];
          return {
            voci: {
              ...state.voci,
              [commessaId]: list.filter((v) => v.id !== voceId),
            },
          };
        }),

      setVoci: (commessaId, voci) =>
        set((state) => ({
          voci: {
            ...state.voci,
            [commessaId]: voci,
          },
        })),
    }),
    { name: 'my-archinext-store' }
  )
);

export function useAttiva() {
  const commesse = useStore((s) => s.commesse);
  const attivaId = useStore((s) => s.attivaId);
  const commessa = commesse.find((c) => c.id === attivaId) ?? commesse[0] ?? null;
  return { commessa };
}