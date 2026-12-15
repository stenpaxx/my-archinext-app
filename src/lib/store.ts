import { useMemo } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  normalizzaVoceComputo,
  type VoceComputoInput,
  type Commessa,
  type VerificaRAI,
  type VoceComputo,
} from './normalizers';
import { caricaDaSupabase, sincronizzaCommessaSuSupabase } from './supabaseSync';

export const EMPTY_VANI: unknown[] = [];
export const EMPTY_VOCI: unknown[] = [];
export const EMPTY_STEPS: boolean[] = [false, false, false, false, false, false];

type StepList = boolean[];

interface AppState {
  commesse: Commessa[];
  commessaAttiva: Commessa | null;
  attivaId: string;
  moduloAttivo: string;
  steps: Record<string, StepList>;
  vani: Record<string, unknown[]>;
  voci: Record<string, unknown[]>;
  isSyncing: boolean;

  setModuloAttivo: (modulo: string) => void;
  selezionaCommessa: (id: string) => void;
  creaCommessa: (nuova: Partial<Commessa> & { titolo?: string; indirizzo?: string }) => void;
  aggiornaCommessa: (
    idOrDati: string | Partial<Commessa>,
    datiSeSecondo?: Partial<Commessa>
  ) => void;
  eliminaCommessa: (id: string) => void;
  toggleStep: (commessaId: string, stepIndex: number) => void;
  setStepStato: (commessaId: string, stepIndex: number, completato: boolean) => void;

  aggiungiVerificaRAI: (verifica: VerificaRAI) => void;
  rimuoviVerificaRAI: (id: string) => void;

  aggiungiVoceComputo: (voce: VoceComputoInput) => void;
  aggiornaVoceComputo: (id: string, dati: Partial<VoceComputoInput>) => void;
  rimuoviVoceComputo: (id: string) => void;

  caricaCommesseCloud: () => Promise<void>;
  salvaCommessaCloud: () => Promise<boolean>;
}

const commessaIniziale: Commessa = {
  id: 'commessa-demo-01',
  codiceCommessa: 'RM-2026-001',
  titolo: 'Ristrutturazione Appartamento Centro Storico',
  committente: 'Privato',
  indirizzo: 'Via Giulia 45, Roma',
  municipio: 'Municipio I',
  foglio: '482',
  particella: '112',
  subalterno: '14',
  categoriaCatastale: 'A/2',
  zonaNTC: 'ZONA_3',
  vincoloSoprintendenza: true,
  stato: 'In Corso',
  verificheRAI: [],
  vociComputo: [],
};

function normalizzaSteps(raw: unknown): StepList {
  const arr = Array.isArray(raw) ? raw : [];
  return Array.from({ length: 6 }, (_, idx) => Boolean(arr[idx] ?? false));
}

function normalizzaCommessa(
  raw: Partial<Commessa> & Record<string, unknown>,
  idx = 0
): Commessa {
  const id = String(raw.id || `commessa-${Date.now()}-${idx}`);
  const codiceCommessa = String(
    raw.codiceCommessa ||
      (raw.codice as string) ||
      `RM-2026-${String(idx + 1).padStart(3, '0')}`
  );
  const vociRaw = Array.isArray(raw.vociComputo) ? raw.vociComputo : [];
  return {
    ...commessaIniziale,
    ...raw,
    id,
    codiceCommessa,
    titolo: String(raw.titolo || 'Nuova Commessa'),
    indirizzo: String(raw.indirizzo || 'Via del Boschetto, 72, 00184 Roma RM'),
    verificheRAI: Array.isArray(raw.verificheRAI) ? raw.verificheRAI : [],
    vociComputo: vociRaw.map(normalizzaVoceComputo),
  };
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      commesse: [commessaIniziale],
      commessaAttiva: commessaIniziale,
      attivaId: commessaIniziale.id,
      moduloAttivo: 'dashboard',
      steps: {
        [commessaIniziale.id]: [...EMPTY_STEPS],
      },
      vani: {
        [commessaIniziale.id]: EMPTY_VANI,
      },
      voci: {
        [commessaIniziale.id]: EMPTY_VOCI,
      },
      isSyncing: false,

      setModuloAttivo: (modulo) => set({ moduloAttivo: modulo }),

      selezionaCommessa: (id) =>
        set((state) => {
          const trovata = state.commesse.find((c) => c.id === id) || null;
          return {
            commessaAttiva: trovata,
            attivaId: trovata ? trovata.id : '',
            steps: trovata
              ? {
                  ...state.steps,
                  [trovata.id]: normalizzaSteps(state.steps?.[trovata.id]),
                }
              : state.steps,
          };
        }),

      creaCommessa: (nuova) =>
        set((state) => {
          const creata = normalizzaCommessa(
            nuova as Partial<Commessa> & Record<string, unknown>,
            state.commesse.length
          );
          return {
            commesse: [creata, ...state.commesse],
            commessaAttiva: creata,
            attivaId: creata.id,
            steps: {
              ...state.steps,
              [creata.id]: [...EMPTY_STEPS],
            },
            vani: {
              ...state.vani,
              [creata.id]: EMPTY_VANI,
            },
            voci: {
              ...state.voci,
              [creata.id]: EMPTY_VOCI,
            },
          };
        }),

      aggiornaCommessa: (idOrDati, datiSeSecondo) =>
        set((state) => {
          const targetId =
            typeof idOrDati === 'string'
              ? idOrDati
              : state.commessaAttiva?.id || state.attivaId || state.commesse[0]?.id;
          const patch = (
            typeof idOrDati === 'string' ? datiSeSecondo ?? {} : idOrDati ?? {}
          ) as Partial<Commessa> & Record<string, unknown>;

          if (!targetId) return state;

          const base =
            state.commesse.find((c) => c.id === targetId) ||
            (state.commessaAttiva?.id === targetId ? state.commessaAttiva : null);
          if (!base) return state;

          const vociNormalizzate = Array.isArray(patch.vociComputo)
            ? patch.vociComputo.map(normalizzaVoceComputo)
            : undefined;

          const aggiornata: Commessa = {
            ...base,
            ...patch,
            id: base.id,
            ...(vociNormalizzate ? { vociComputo: vociNormalizzate } : {}),
          };

          const nuoveCommesse = state.commesse.map((c) =>
            c.id === aggiornata.id ? aggiornata : c
          );
          const nuovaAttiva =
            state.commessaAttiva?.id === aggiornata.id ? aggiornata : state.commessaAttiva;

          return {
            commesse: nuoveCommesse,
            commessaAttiva: nuovaAttiva,
            attivaId: nuovaAttiva?.id ?? state.attivaId,
            steps: {
              ...state.steps,
              [aggiornata.id]: normalizzaSteps(state.steps?.[aggiornata.id]),
            },
            ...(vociNormalizzate
              ? {
                  voci: {
                    ...state.voci,
                    [aggiornata.id]: vociNormalizzate,
                  },
                }
              : {}),
          };
        }),

      eliminaCommessa: (id) =>
        set((state) => {
          const rimaste = state.commesse.filter((c) => c.id !== id);
          const nuovaAttiva =
            state.commessaAttiva?.id === id ? rimaste[0] || null : state.commessaAttiva;
          const nextSteps = { ...state.steps };
          const nextVani = { ...state.vani };
          const nextVoci = { ...state.voci };
          delete nextSteps[id];
          delete nextVani[id];
          delete nextVoci[id];
          return {
            commesse: rimaste,
            commessaAttiva: nuovaAttiva,
            attivaId: nuovaAttiva?.id ?? '',
            steps: nextSteps,
            vani: nextVani,
            voci: nextVoci,
          };
        }),

      toggleStep: (commessaId, stepIndex) =>
        set((state) => {
          const id = commessaId || state.commessaAttiva?.id || state.attivaId;
          if (!id || stepIndex < 0 || stepIndex > 5) return state;
          const attuale = normalizzaSteps(state.steps?.[id]);
          attuale[stepIndex] = !attuale[stepIndex];
          return {
            steps: {
              ...state.steps,
              [id]: attuale,
            },
          };
        }),

      setStepStato: (commessaId, stepIndex, completato) =>
        set((state) => {
          const id = commessaId || state.commessaAttiva?.id || state.attivaId;
          if (!id || stepIndex < 0 || stepIndex > 5) return state;
          const attuale = normalizzaSteps(state.steps?.[id]);
          attuale[stepIndex] = Boolean(completato);
          return {
            steps: {
              ...state.steps,
              [id]: attuale,
            },
          };
        }),

      aggiungiVerificaRAI: (verifica) =>
        set((state) => {
          const attiva =
            state.commessaAttiva || state.commesse.find((c) => c.id === state.attivaId);
          if (!attiva) return state;
          const aggiornata: Commessa = {
            ...attiva,
            verificheRAI: [...(attiva.verificheRAI || []), verifica],
          };
          return {
            commessaAttiva: aggiornata,
            commesse: state.commesse.map((c) => (c.id === aggiornata.id ? aggiornata : c)),
          };
        }),

      rimuoviVerificaRAI: (id) =>
        set((state) => {
          const attiva =
            state.commessaAttiva || state.commesse.find((c) => c.id === state.attivaId);
          if (!attiva) return state;
          const aggiornata: Commessa = {
            ...attiva,
            verificheRAI: (attiva.verificheRAI || []).filter((v) => v.id !== id),
          };
          return {
            commessaAttiva: aggiornata,
            commesse: state.commesse.map((c) => (c.id === aggiornata.id ? aggiornata : c)),
          };
        }),

      aggiungiVoceComputo: (voce) =>
        set((state) => {
          const attiva =
            state.commessaAttiva || state.commesse.find((c) => c.id === state.attivaId);
          if (!attiva) return state;
          const vocePulita: VoceComputo = normalizzaVoceComputo(voce);
          const aggiornate = [...(attiva.vociComputo || []), vocePulita];
          const aggiornata: Commessa = {
            ...attiva,
            vociComputo: aggiornate,
          };
          return {
            commessaAttiva: aggiornata,
            commesse: state.commesse.map((c) => (c.id === aggiornata.id ? aggiornata : c)),
            voci: {
              ...state.voci,
              [aggiornata.id]: aggiornate,
            },
          };
        }),

      aggiornaVoceComputo: (id, dati) =>
        set((state) => {
          const attiva =
            state.commessaAttiva || state.commesse.find((c) => c.id === state.attivaId);
          if (!attiva) return state;
          const aggiornate = (attiva.vociComputo || []).map((v) =>
            v.id === id ? normalizzaVoceComputo({ ...v, ...dati, id }) : v
          );
          const aggiornata: Commessa = {
            ...attiva,
            vociComputo: aggiornate,
          };
          return {
            commessaAttiva: aggiornata,
            commesse: state.commesse.map((c) => (c.id === aggiornata.id ? aggiornata : c)),
            voci: {
              ...state.voci,
              [aggiornata.id]: aggiornate,
            },
          };
        }),

      rimuoviVoceComputo: (id) =>
        set((state) => {
          const attiva =
            state.commessaAttiva || state.commesse.find((c) => c.id === state.attivaId);
          if (!attiva) return state;
          const aggiornate = (attiva.vociComputo || []).filter((v) => v.id !== id);
          const aggiornata: Commessa = {
            ...attiva,
            vociComputo: aggiornate,
          };
          return {
            commessaAttiva: aggiornata,
            commesse: state.commesse.map((c) => (c.id === aggiornata.id ? aggiornata : c)),
            voci: {
              ...state.voci,
              [aggiornata.id]: aggiornate,
            },
          };
        }),

      caricaCommesseCloud: async () => {
        set({ isSyncing: true });
        try {
          const res = await caricaDaSupabase();
          const listaRaw = Array.isArray(res)
            ? res
            : Array.isArray((res as { commesse?: unknown[] } | null)?.commesse)
              ? (res as { commesse: unknown[] }).commesse
              : [];
          if (listaRaw.length > 0) {
            const lista = listaRaw.map((item, idx) =>
              normalizzaCommessa(
                (item ?? {}) as Partial<Commessa> & Record<string, unknown>,
                idx
              )
            );
            const correnteId = get().commessaAttiva?.id || get().attivaId;
            const attiva = lista.find((c) => c.id === correnteId) || lista[0];
            set((state) => ({
              commesse: lista,
              commessaAttiva: attiva,
              attivaId: attiva.id,
              steps: {
                ...state.steps,
                [attiva.id]: normalizzaSteps(state.steps?.[attiva.id]),
              },
            }));
          }
        } finally {
          set({ isSyncing: false });
        }
      },

      salvaCommessaCloud: async () => {
        const state = get();
        const attiva =
          state.commessaAttiva || state.commesse.find((c) => c.id === state.attivaId);
        if (!attiva) return false;
        set({ isSyncing: true });
        try {
          const ok = await sincronizzaCommessaSuSupabase(
            attiva,
            state.vani?.[attiva.id] ?? EMPTY_VANI,
            state.voci?.[attiva.id] ?? EMPTY_VOCI
          );
          return Boolean(ok);
        } finally {
          set({ isSyncing: false });
        }
      },
    }),
    {
      name: 'my-archinext-store-v6',
      partialize: (state) => ({
        commesse: state.commesse,
        commessaAttiva: state.commessaAttiva,
        attivaId: state.attivaId,
        moduloAttivo: state.moduloAttivo,
        steps: state.steps,
        vani: state.vani,
        voci: state.voci,
      }),
    }
  )
);

export const useStore = useAppStore;

export function useAttiva() {
  const commessaAttiva = useAppStore((s) => s.commessaAttiva);
  const commesse = useAppStore((s) => s.commesse);
  const attivaId = useAppStore((s) => s.attivaId);
  const aggiornaCommessa = useAppStore((s) => s.aggiornaCommessa);

  const commessaRisolta = useMemo(
    () => commessaAttiva || commesse.find((c) => c.id === attivaId) || null,
    [commessaAttiva, commesse, attivaId]
  );

  return useMemo(
    () => ({
      commessaAttiva: commessaRisolta,
      commessa: commessaRisolta,
      aggiornaCommessa,
    }),
    [commessaRisolta, aggiornaCommessa]
  );
}