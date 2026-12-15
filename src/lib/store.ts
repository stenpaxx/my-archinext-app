import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import {
  normalizzaVoceComputo,
  normalizzaVano,
  deserializzaVincoliEDettagli,
  type Commessa,
  type VerificaRAI,
  type VoceComputo,
  type Vano,
} from './normalizers';
import {
  caricaDaSupabase,
  sincronizzaCommessaSuSupabase,
} from './supabaseSync';

export interface StepWorkflow {
  id: string;
  numero?: number;
  titolo: string;
  stato?: 'da_fare' | 'in_corso' | 'completato' | 'bloccato' | string;
  completato?: boolean;
  note?: string;
}

export const EMPTY_STEPS: StepWorkflow[] = [];
export const EMPTY_VANI: Vano[] = [];
export const EMPTY_VOCI: VoceComputo[] = [];
export const EMPTY_RAI: VerificaRAI[] = [];

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface AppState {
  commesse: Commessa[];
  commessaAttivaId: string | null;
  steps: Record<string, StepWorkflow[]>;
  voci: Record<string, VoceComputo[]>;
  vani: Record<string, Vano[]>;
  verificheRai: Record<string, VerificaRAI[]>;
  dirtyByCommessa: Record<string, boolean>;
  syncStatus: SyncStatus;
  lastSyncError: string | null;
  lastSyncAt: string | null;

  selezionaCommessa: (commessaId: string | null) => void;
  salvaCommessa: (commessaInput: Partial<Commessa> & { id?: string }) => Commessa;
  rimuoviCommessa: (commessaId: string) => void;
  ripristinaCommesseLocali: () => number;

  setSteps: (commessaId: string, nuoviSteps: StepWorkflow[]) => void;
  aggiornaStep: (
    commessaId: string,
    stepId: string,
    patch: Partial<StepWorkflow>
  ) => void;

  setVociComputo: (commessaId: string, nuoveVoci: VoceComputo[]) => void;
  aggiungiOrAggiornaVoce: (
    commessaId: string,
    voceInput: Partial<VoceComputo> & { id?: string }
  ) => void;
  rimuoviVoce: (commessaId: string, voceId: string) => void;

  setVani: (commessaId: string, nuoviVani: Vano[]) => void;
  aggiungiOrAggiornaVano: (
    commessaId: string,
    vanoInput: Partial<Vano> & { id?: string }
  ) => void;
  rimuoviVano: (commessaId: string, vanoId: string) => void;

  setVerificheRai: (commessaId: string, verifiche: VerificaRAI[]) => void;

  sincronizzaCommessa: (commessaId?: string) => Promise<boolean>;
  caricaStatoRemoto: () => Promise<boolean>;
  resetErroreSync: () => void;
}

export const STORE_VERSION = 7;

const LEGACY_KEYS = ['my-archinext-store-v6', 'my-archinext-store'];

function normalizzaStep(step: Partial<StepWorkflow>, index: number): StepWorkflow {
  const completato =
    typeof step.completato === 'boolean'
      ? step.completato
      : step.stato === 'completato';
  return {
    id:
      typeof step.id === 'string' && step.id.trim().length > 0
        ? step.id.trim()
        : `step_${index + 1}`,
    numero: typeof step.numero === 'number' ? step.numero : index + 1,
    titolo:
      typeof step.titolo === 'string' && step.titolo.trim().length > 0
        ? step.titolo.trim()
        : `Step ${index + 1}`,
    stato:
      typeof step.stato === 'string' && step.stato.trim().length > 0
        ? step.stato.trim()
        : completato
          ? 'completato'
          : 'da_fare',
    completato,
    note: typeof step.note === 'string' ? step.note : undefined,
  };
}

function normalizzaCommessaCompleta(
  input: Partial<Commessa> & { id?: string; steps?: StepWorkflow[] },
  fallbackId?: string
): Commessa {
  const nowIso = new Date().toISOString();
  const id =
    typeof input.id === 'string' && input.id.trim().length > 0
      ? input.id.trim()
      : fallbackId && fallbackId.trim().length > 0
        ? fallbackId.trim()
        : `commessa_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const { vincoli, dettagli } = deserializzaVincoliEDettagli(
    input.vincoli ?? input.dettagli
  );

  const vincoliFinali =
    Array.isArray(input.vincoli) && input.vincoli.length > 0
      ? input.vincoli
          .map((v) => (typeof v === 'string' ? v.trim() : String(v ?? '').trim()))
          .filter(Boolean)
      : vincoli;

  const vociNormalizzate = Array.isArray(input.vociComputo)
    ? input.vociComputo.map((v) => normalizzaVoceComputo({ ...v, commessaId: id }))
    : [];

  const vaniNormalizzati = Array.isArray(input.vani)
    ? input.vani.map((vn) => normalizzaVano({ ...vn, commessaId: id }))
    : [];

  const raiNormalizzate = Array.isArray(input.verificheRai)
    ? input.verificheRai.map((r) => ({ ...r, commessaId: id }))
    : [];

  return {
    ...input,
    id,
    titolo:
      typeof input.titolo === 'string' && input.titolo.trim().length > 0
        ? input.titolo.trim()
        : 'Nuova Commessa',
    vincoli: vincoliFinali,
    dettagli,
    vociComputo: vociNormalizzate,
    vani: vaniNormalizzati,
    verificheRai: raiNormalizzate,
    updatedAt:
      typeof input.updatedAt === 'string' && input.updatedAt.trim().length > 0
        ? input.updatedAt
        : nowIso,
  };
}

function estraiStatoDaChiaveLocale(rawJson: string | null): Partial<AppState> | null {
  if (!rawJson) return null;
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const obj = parsed as { state?: unknown };
    if (obj.state && typeof obj.state === 'object') {
      return obj.state as Partial<AppState>;
    }
    return parsed as Partial<AppState>;
  } catch {
    return null;
  }
}

function recuperaStatoDaChiaviPrecedenti(): Partial<AppState>[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  const trovati: Partial<AppState>[] = [];
  for (const key of LEGACY_KEYS) {
    const stato = estraiStatoDaChiaveLocale(window.localStorage.getItem(key));
    if (stato && Array.isArray(stato.commesse) && stato.commesse.length > 0) {
      trovati.push(stato);
    }
  }
  return trovati;
}

function unisciCommesse(
  listaBase: ReadonlyArray<Partial<Commessa>>,
  listaExtra: ReadonlyArray<Partial<Commessa>>
): Commessa[] {
  const mappa = new Map<string, Commessa>();
  for (const c of [...listaBase, ...listaExtra]) {
    const norm = normalizzaCommessaCompleta(c);
    const esistente = mappa.get(norm.id);
    if (!esistente) {
      mappa.set(norm.id, norm);
    } else {
      mappa.set(
        norm.id,
        normalizzaCommessaCompleta(
          {
            ...esistente,
            ...norm,
            vociComputo:
              norm.vociComputo.length > 0
                ? norm.vociComputo
                : esistente.vociComputo,
            vani: norm.vani.length > 0 ? norm.vani : esistente.vani,
            verificheRai:
              norm.verificheRai.length > 0
                ? norm.verificheRai
                : esistente.verificheRai,
          },
          norm.id
        )
      );
    }
  }
  return Array.from(mappa.values());
}

function costruisciStatoMigrato(persistedState: unknown): AppState {
  const baseRaw = (persistedState ?? {}) as Partial<AppState>;
  const legacyList = recuperaStatoDaChiaviPrecedenti();
  const legacyMerged = legacyList.reduce<Partial<AppState>>(
    (acc, item) => ({
      ...acc,
      ...item,
      commesse: unisciCommesse(acc.commesse ?? [], item.commesse ?? []),
      commessaAttivaId: acc.commessaAttivaId ?? item.commessaAttivaId ?? null,
      steps: { ...(acc.steps ?? {}), ...(item.steps ?? {}) },
      voci: { ...(acc.voci ?? {}), ...(item.voci ?? {}) },
      vani: { ...(acc.vani ?? {}), ...(item.vani ?? {}) },
      verificheRai: { ...(acc.verificheRai ?? {}), ...(item.verificheRai ?? {}) },
    }),
    {}
  );

  const commesseUnite = unisciCommesse(
    legacyMerged.commesse ?? [],
    baseRaw.commesse ?? []
  );

  const raw: Partial<AppState> = {
    ...legacyMerged,
    ...baseRaw,
    commesse: commesseUnite,
    commessaAttivaId:
      baseRaw.commessaAttivaId ?? legacyMerged.commessaAttivaId ?? null,
    steps: {
      ...(legacyMerged.steps ?? {}),
      ...(baseRaw.steps ?? {}),
    },
    voci: {
      ...(legacyMerged.voci ?? {}),
      ...(baseRaw.voci ?? {}),
    },
    vani: {
      ...(legacyMerged.vani ?? {}),
      ...(baseRaw.vani ?? {}),
    },
    verificheRai: {
      ...(legacyMerged.verificheRai ?? {}),
      ...(baseRaw.verificheRai ?? {}),
    },
  };

  const stepsMap: Record<string, StepWorkflow[]> = {};
  const vociMap: Record<string, VoceComputo[]> = {};
  const vaniMap: Record<string, Vano[]> = {};
  const raiMap: Record<string, VerificaRAI[]> = {};

  const commesseNormalizzate = commesseUnite.map((c) => {
    const norm = normalizzaCommessaCompleta(c);
    const stepsSource = Array.isArray(raw.steps?.[norm.id])
      ? raw.steps[norm.id]
      : [];
    const vociSource =
      Array.isArray(raw.voci?.[norm.id]) && raw.voci[norm.id].length > 0
        ? raw.voci[norm.id]
        : (norm.vociComputo ?? []);
    const vaniSource =
      Array.isArray(raw.vani?.[norm.id]) && raw.vani[norm.id].length > 0
        ? raw.vani[norm.id]
        : (norm.vani ?? []);
    const raiSource =
      Array.isArray(raw.verificheRai?.[norm.id]) &&
      raw.verificheRai[norm.id].length > 0
        ? raw.verificheRai[norm.id]
        : (norm.verificheRai ?? []);

    const stepsPuliti = stepsSource.map((st, i) => normalizzaStep(st, i));
    const vociPulite = vociSource.map((v) =>
      normalizzaVoceComputo({ ...v, commessaId: norm.id })
    );
    const vaniPuliti = vaniSource.map((vn) =>
      normalizzaVano({ ...vn, commessaId: norm.id })
    );
    const raiPulite = raiSource.map((r) => ({
      ...r,
      commessaId: norm.id,
    }));

    stepsMap[norm.id] = stepsPuliti;
    vociMap[norm.id] = vociPulite;
    vaniMap[norm.id] = vaniPuliti;
    raiMap[norm.id] = raiPulite;

    return {
      ...norm,
      vociComputo: vociPulite,
      vani: vaniPuliti,
      verificheRai: raiPulite,
    };
  });

  const attivaId =
    typeof raw.commessaAttivaId === 'string' &&
    commesseNormalizzate.some((c) => c.id === raw.commessaAttivaId)
      ? raw.commessaAttivaId
      : (commesseNormalizzate[0]?.id ?? null);

  return {
    commesse: commesseNormalizzate,
    commessaAttivaId: attivaId,
    steps: stepsMap,
    voci: vociMap,
    vani: vaniMap,
    verificheRai: raiMap,
    dirtyByCommessa:
      raw.dirtyByCommessa && typeof raw.dirtyByCommessa === 'object'
        ? raw.dirtyByCommessa
        : {},
    syncStatus: 'idle',
    lastSyncError: null,
    lastSyncAt: typeof raw.lastSyncAt === 'string' ? raw.lastSyncAt : null,
  } as AppState;
}

function aggiornaVociInterno(
  state: AppState,
  commessaId: string,
  computeNext: (correnti: VoceComputo[]) => VoceComputo[]
): Partial<AppState> {
  const nowIso = new Date().toISOString();
  const base = state.voci[commessaId] ?? [];
  const normalizzate = computeNext(base).map((v) =>
    normalizzaVoceComputo({ ...v, commessaId })
  );

  return {
    voci: {
      ...state.voci,
      [commessaId]: normalizzate,
    },
    commesse: state.commesse.map((c) =>
      c.id === commessaId
        ? { ...c, vociComputo: normalizzate, updatedAt: nowIso }
        : c
    ),
    dirtyByCommessa: {
      ...state.dirtyByCommessa,
      [commessaId]: true,
    },
  };
}

function aggiornaVaniInterno(
  state: AppState,
  commessaId: string,
  computeNext: (correnti: Vano[]) => Vano[]
): Partial<AppState> {
  const nowIso = new Date().toISOString();
  const base = state.vani[commessaId] ?? [];
  const normalizzati = computeNext(base).map((vn) =>
    normalizzaVano({ ...vn, commessaId })
  );

  return {
    vani: {
      ...state.vani,
      [commessaId]: normalizzati,
    },
    commesse: state.commesse.map((c) =>
      c.id === commessaId
        ? { ...c, vani: normalizzati, updatedAt: nowIso }
        : c
    ),
    dirtyByCommessa: {
      ...state.dirtyByCommessa,
      [commessaId]: true,
    },
  };
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      commesse: [],
      commessaAttivaId: null,
      steps: {},
      voci: {},
      vani: {},
      verificheRai: {},
      dirtyByCommessa: {},
      syncStatus: 'idle',
      lastSyncError: null,
      lastSyncAt: null,

      selezionaCommessa: (commessaId) =>
        set((state) => ({
          commessaAttivaId:
            commessaId && state.commesse.some((c) => c.id === commessaId)
              ? commessaId
              : commessaId === null
                ? null
                : state.commessaAttivaId,
        })),

      salvaCommessa: (commessaInput) => {
        const existing = commessaInput.id
          ? get().commesse.find((c) => c.id === commessaInput.id)
          : undefined;
        const normalizzata = normalizzaCommessaCompleta(
          {
            ...existing,
            ...commessaInput,
            updatedAt: new Date().toISOString(),
          },
          existing?.id
        );

        set((state) => {
          const idx = state.commesse.findIndex((c) => c.id === normalizzata.id);
          const nextCommesse =
            idx >= 0
              ? state.commesse.map((c, i) => (i === idx ? normalizzata : c))
              : [normalizzata, ...state.commesse];

          const rawSteps = (commessaInput as { steps?: StepWorkflow[] }).steps;
          const stepsCommessa =
            Array.isArray(rawSteps) && rawSteps.length > 0
              ? rawSteps.map((st, i) => normalizzaStep(st, i))
              : (state.steps[normalizzata.id] ?? []);

          const vociCommessa =
            normalizzata.vociComputo && normalizzata.vociComputo.length > 0
              ? normalizzata.vociComputo
              : (state.voci[normalizzata.id] ?? []);

          const vaniCommessa =
            normalizzata.vani && normalizzata.vani.length > 0
              ? normalizzata.vani
              : (state.vani[normalizzata.id] ?? []);

          const raiCommessa =
            normalizzata.verificheRai && normalizzata.verificheRai.length > 0
              ? normalizzata.verificheRai
              : (state.verificheRai[normalizzata.id] ?? []);

          return {
            commesse: nextCommesse,
            commessaAttivaId: state.commessaAttivaId ?? normalizzata.id,
            steps: {
              ...state.steps,
              [normalizzata.id]: stepsCommessa,
            },
            voci: {
              ...state.voci,
              [normalizzata.id]: vociCommessa.map((v) =>
                normalizzaVoceComputo({ ...v, commessaId: normalizzata.id })
              ),
            },
            vani: {
              ...state.vani,
              [normalizzata.id]: vaniCommessa.map((vn) =>
                normalizzaVano({ ...vn, commessaId: normalizzata.id })
              ),
            },
            verificheRai: {
              ...state.verificheRai,
              [normalizzata.id]: raiCommessa.map((r) => ({
                ...r,
                commessaId: normalizzata.id,
              })),
            },
            dirtyByCommessa: {
              ...state.dirtyByCommessa,
              [normalizzata.id]: true,
            },
          };
        });

        return normalizzata;
      },

      rimuoviCommessa: (commessaId) =>
        set((state) => {
          const nextCommesse = state.commesse.filter((c) => c.id !== commessaId);
          const { [commessaId]: _s, ...restSteps } = state.steps;
          const { [commessaId]: _v, ...restVoci } = state.voci;
          const { [commessaId]: _vn, ...restVani } = state.vani;
          const { [commessaId]: _r, ...restRai } = state.verificheRai;
          const { [commessaId]: _d, ...restDirty } = state.dirtyByCommessa;

          return {
            commesse: nextCommesse,
            commessaAttivaId:
              state.commessaAttivaId === commessaId
                ? (nextCommesse[0]?.id ?? null)
                : state.commessaAttivaId,
            steps: restSteps,
            voci: restVoci,
            vani: restVani,
            verificheRai: restRai,
            dirtyByCommessa: restDirty,
          };
        }),

      ripristinaCommesseLocali: () => {
        const curr = get();
        const ricostruito = costruisciStatoMigrato({
          commesse: curr.commesse,
          commessaAttivaId: curr.commessaAttivaId,
          steps: curr.steps,
          voci: curr.voci,
          vani: curr.vani,
          verificheRai: curr.verificheRai,
          dirtyByCommessa: curr.dirtyByCommessa,
          lastSyncAt: curr.lastSyncAt,
        });

        if (ricostruito.commesse.length > 0) {
          set({
            commesse: ricostruito.commesse,
            commessaAttivaId:
              curr.commessaAttivaId &&
              ricostruito.commesse.some((c) => c.id === curr.commessaAttivaId)
                ? curr.commessaAttivaId
                : ricostruito.commesse[0].id,
            steps: ricostruito.steps,
            voci: ricostruito.voci,
            vani: ricostruito.vani,
            verificheRai: ricostruito.verificheRai,
          });
        }
        return ricostruito.commesse.length;
      },

      setSteps: (commessaId, nuoviSteps) =>
        set((state) => ({
          steps: {
            ...state.steps,
            [commessaId]: (nuoviSteps ?? []).map((st, i) =>
              normalizzaStep(st, i)
            ),
          },
          dirtyByCommessa: {
            ...state.dirtyByCommessa,
            [commessaId]: true,
          },
        })),

      aggiornaStep: (commessaId, stepId, patch) =>
        set((state) => {
          const correnti = state.steps[commessaId] ?? [];
          const aggiornati = correnti.map((st, i) =>
            st.id === stepId ? normalizzaStep({ ...st, ...patch }, i) : st
          );
          return {
            steps: {
              ...state.steps,
              [commessaId]: aggiornati,
            },
            dirtyByCommessa: {
              ...state.dirtyByCommessa,
              [commessaId]: true,
            },
          };
        }),

      setVociComputo: (commessaId, nuoveVoci) =>
        set((state) => aggiornaVociInterno(state, commessaId, () => nuoveVoci)),

      aggiungiOrAggiornaVoce: (commessaId, voceInput) =>
        set((state) =>
          aggiornaVociInterno(state, commessaId, (correnti) => {
            const voceNorm = normalizzaVoceComputo({
              ...voceInput,
              commessaId,
            });
            const idx = correnti.findIndex((item) => item.id === voceNorm.id);
            if (idx >= 0) {
              const copia = [...correnti];
              copia[idx] = voceNorm;
              return copia;
            }
            return [...correnti, voceNorm];
          })
        ),

      rimuoviVoce: (commessaId, voceId) =>
        set((state) =>
          aggiornaVociInterno(state, commessaId, (correnti) =>
            correnti.filter((item) => item.id !== voceId)
          )
        ),

      setVani: (commessaId, nuoviVani) =>
        set((state) => aggiornaVaniInterno(state, commessaId, () => nuoviVani)),

      aggiungiOrAggiornaVano: (commessaId, vanoInput) =>
        set((state) =>
          aggiornaVaniInterno(state, commessaId, (correnti) => {
            const vanoNorm = normalizzaVano({
              ...vanoInput,
              commessaId,
            });
            const idx = correnti.findIndex((item) => item.id === vanoNorm.id);
            if (idx >= 0) {
              const copia = [...correnti];
              copia[idx] = vanoNorm;
              return copia;
            }
            return [...correnti, vanoNorm];
          })
        ),

      rimuoviVano: (commessaId, vanoId) =>
        set((state) =>
          aggiornaVaniInterno(state, commessaId, (correnti) =>
            correnti.filter((item) => item.id !== vanoId)
          )
        ),

      setVerificheRai: (commessaId, verifiche) =>
        set((state) => {
          const nowIso = new Date().toISOString();
          const normalizzate = verifiche.map((r) => ({
            ...r,
            commessaId,
          }));
          return {
            verificheRai: {
              ...state.verificheRai,
              [commessaId]: normalizzate,
            },
            commesse: state.commesse.map((c) =>
              c.id === commessaId
                ? { ...c, verificheRai: normalizzate, updatedAt: nowIso }
                : c
            ),
            dirtyByCommessa: {
              ...state.dirtyByCommessa,
              [commessaId]: true,
            },
          };
        }),

      sincronizzaCommessa: async (commessaId) => {
        const state = get();
        const targetId = commessaId ?? state.commessaAttivaId;
        if (!targetId) {
          set({
            syncStatus: 'error',
            lastSyncError: 'Nessuna commessa selezionata da sincronizzare.',
          });
          return false;
        }

        const commessa = state.commesse.find((c) => c.id === targetId);
        if (!commessa) {
          set({
            syncStatus: 'error',
            lastSyncError: `Commessa "${targetId}" non trovata nello stato locale.`,
          });
          return false;
        }

        set({ syncStatus: 'syncing', lastSyncError: null });

        const vociCommessa = (state.voci[targetId] ?? commessa.vociComputo ?? []).map(
          (v) => normalizzaVoceComputo({ ...v, commessaId: targetId })
        );
        const raiCommessa = (
          state.verificheRai[targetId] ??
          commessa.verificheRai ??
          []
        ).map((r) => ({ ...r, commessaId: targetId }));

        const res = await sincronizzaCommessaSuSupabase(
          {
            ...commessa,
            vociComputo: vociCommessa,
            verificheRai: raiCommessa,
          },
          vociCommessa,
          raiCommessa
        );

        if (!res.ok) {
          set({
            syncStatus: 'error',
            lastSyncError: res.error ?? 'Errore durante la sincronizzazione.',
          });
          return false;
        }

        const nowIso = new Date().toISOString();
        set((curr) => ({
          syncStatus: 'synced',
          lastSyncError: null,
          lastSyncAt: nowIso,
          dirtyByCommessa: {
            ...curr.dirtyByCommessa,
            [targetId]: false,
          },
        }));
        return true;
      },

      caricaStatoRemoto: async () => {
        set({ syncStatus: 'syncing', lastSyncError: null });
        const res = await caricaDaSupabase();

        if (!res.ok || !res.data) {
          set({
            syncStatus: 'error',
            lastSyncError: res.error ?? 'Impossibile caricare i dati da Supabase.',
          });
          return false;
        }

        const { commesse: remoteCommesse, vociByCommessa, verificheRaiByCommessa } =
          res.data;

        set((curr) => {
          const nextVoci: Record<string, VoceComputo[]> = { ...curr.voci };
          const nextRai: Record<string, VerificaRAI[]> = { ...curr.verificheRai };

          const mergedCommesse = remoteCommesse.map((rem) => {
            const local = curr.commesse.find((c) => c.id === rem.id);
            const isDirty = Boolean(curr.dirtyByCommessa[rem.id]);
            const localTime = local?.updatedAt ? Date.parse(local.updatedAt) : 0;
            const remoteTime = rem.updatedAt ? Date.parse(rem.updatedAt) : 0;

            if (isDirty || localTime > remoteTime) {
              return local
                ? normalizzaCommessaCompleta(local, local.id)
                : normalizzaCommessaCompleta(rem, rem.id);
            }

            const vociRemote = (vociByCommessa[rem.id] ?? []).map((v) =>
              normalizzaVoceComputo({ ...v, commessaId: rem.id })
            );
            const raiRemote = (verificheRaiByCommessa[rem.id] ?? []).map((r) => ({
              ...r,
              commessaId: rem.id,
            }));

            nextVoci[rem.id] = vociRemote;
            nextRai[rem.id] = raiRemote;

            return normalizzaCommessaCompleta(
              {
                ...local,
                ...rem,
                vociComputo: vociRemote,
                verificheRai: raiRemote,
              },
              rem.id
            );
          });

          for (const local of curr.commesse) {
            if (!mergedCommesse.some((c) => c.id === local.id)) {
              mergedCommesse.push(normalizzaCommessaCompleta(local, local.id));
            }
          }

          const attivaId =
            curr.commessaAttivaId &&
            mergedCommesse.some((c) => c.id === curr.commessaAttivaId)
              ? curr.commessaAttivaId
              : (mergedCommesse[0]?.id ?? null);

          return {
            commesse: mergedCommesse,
            commessaAttivaId: attivaId,
            voci: nextVoci,
            verificheRai: nextRai,
            syncStatus: 'synced',
            lastSyncError: null,
            lastSyncAt: new Date().toISOString(),
          };
        });

        return true;
      },

      resetErroreSync: () =>
        set({
          lastSyncError: null,
          syncStatus: 'idle',
        }),
    }),
    {
      name: 'my-archinext-store-v7',
      version: STORE_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        commesse: state.commesse,
        commessaAttivaId: state.commessaAttivaId,
        steps: state.steps,
        voci: state.voci,
        vani: state.vani,
        verificheRai: state.verificheRai,
        dirtyByCommessa: state.dirtyByCommessa,
        lastSyncAt: state.lastSyncAt,
      }),
      migrate: (persistedState) => costruisciStatoMigrato(persistedState),
      onRehydrateStorage: () => (state) => {
        const ricostruito = costruisciStatoMigrato(state ?? {});
        if (ricostruito.commesse.length > 0) {
          useAppStore.setState({
            commesse: ricostruito.commesse,
            commessaAttivaId:
              state?.commessaAttivaId &&
              ricostruito.commesse.some((c) => c.id === state.commessaAttivaId)
                ? state.commessaAttivaId
                : ricostruito.commesse[0].id,
            steps: ricostruito.steps,
            voci: ricostruito.voci,
            vani: ricostruito.vani,
            verificheRai: ricostruito.verificheRai,
          });
        }
      },
    }
  )
);

export const useStore = useAppStore;

export function useAttiva(): Commessa | null {
  return useAppStore((state) => {
    if (!state.commessaAttivaId) return state.commesse[0] ?? null;
    return (
      state.commesse.find((c) => c.id === state.commessaAttivaId) ??
      state.commesse[0] ??
      null
    );
  });
}