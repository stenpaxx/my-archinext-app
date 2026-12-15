import { supabase } from './supabase';
import {
  normalizzaVoceComputo,
  serializzaVincoliEDettagli,
  deserializzaVincoliEDettagli,
  type Commessa,
  type VerificaRAI,
  type VoceComputo,
} from './normalizers';

export interface SyncPayloadCommesse {
  commesse: Commessa[];
  vociByCommessa: Record<string, VoceComputo[]>;
  verificheRaiByCommessa: Record<string, VerificaRAI[]>;
}

export interface SyncResult {
  ok: boolean;
  error?: string;
  data?: SyncPayloadCommesse;
}

interface CommessaRowDb {
  id: string;
  titolo?: string | null;
  codice?: string | null;
  indirizzo?: string | null;
  municipio?: string | null;
  dati_catastali?: string | null;
  titolo_abilitativo?: string | null;
  tessuto_prg?: string | null;
  vincoli_dettagli?: unknown;
  dati?: Record<string, unknown> | null;
  updated_at?: string | null;
}

interface VoceComputoRowDb {
  id: string;
  commessa_id: string;
  dati?: Record<string, unknown> | null;
  codice?: string | null;
  descrizione?: string | null;
  unita_misura?: string | null;
  quantita?: number | string | null;
  prezzo_unitario?: number | string | null;
  importo?: number | string | null;
  sicurezza?: boolean | null;
  wbs?: string | null;
  updated_at?: string | null;
}

interface VerificaRaiRowDb {
  id?: string;
  commessa_id: string;
  vano_id?: string | null;
  nome_vano?: string | null;
  superficie_mq?: number | string | null;
  superficie_finestra_mq?: number | string | null;
  rai?: number | string | null;
  vmc?: boolean | null;
  esito?: boolean | null;
  note?: string | null;
  dati?: Record<string, unknown> | null;
  updated_at?: string | null;
}

function getSupabaseClient() {
  if (!supabase) {
    return null;
  }
  return supabase;
}

function toNumber(val: unknown, fallback = 0): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;
  if (typeof val === 'string') {
    const cleaned = val.trim().replace(',', '.');
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

function mapRowToCommessa(row: CommessaRowDb): Commessa {
  const rawDati =
    row.dati && typeof row.dati === 'object' ? row.dati : ({} as Record<string, unknown>);
  const { vincoli, dettagli } = deserializzaVincoliEDettagli(
    row.vincoli_dettagli ?? rawDati.vincoliDettagli ?? rawDati.dettagli
  );

  const vincoliArray =
    Array.isArray(rawDati.vincoli) && rawDati.vincoli.length > 0
      ? (rawDati.vincoli as string[])
      : vincoli;

  return {
    ...(rawDati as Partial<Commessa>),
    id: String(row.id),
    titolo:
      typeof row.titolo === 'string' && row.titolo.trim().length > 0
        ? row.titolo
        : typeof rawDati.titolo === 'string' && rawDati.titolo.trim().length > 0
          ? rawDati.titolo
          : `Commessa ${row.id}`,
    codice:
      typeof row.codice === 'string'
        ? row.codice
        : typeof rawDati.codice === 'string'
          ? rawDati.codice
          : undefined,
    indirizzo:
      typeof row.indirizzo === 'string'
        ? row.indirizzo
        : typeof rawDati.indirizzo === 'string'
          ? rawDati.indirizzo
          : undefined,
    municipio:
      typeof row.municipio === 'string'
        ? row.municipio
        : typeof rawDati.municipio === 'string'
          ? rawDati.municipio
          : undefined,
    datiCatastali:
      typeof row.dati_catastali === 'string'
        ? row.dati_catastali
        : typeof rawDati.datiCatastali === 'string'
          ? rawDati.datiCatastali
          : undefined,
    titoloAbilitativo:
      typeof row.titolo_abilitativo === 'string'
        ? row.titolo_abilitativo
        : typeof rawDati.titoloAbilitativo === 'string'
          ? rawDati.titoloAbilitativo
          : undefined,
    tessutoPrg:
      typeof row.tessuto_prg === 'string'
        ? row.tessuto_prg
        : typeof rawDati.tessutoPrg === 'string'
          ? rawDati.tessutoPrg
          : undefined,
    vincoli: vincoliArray,
    dettagli,
    updatedAt:
      row.updated_at ??
      (typeof rawDati.updatedAt === 'string' ? rawDati.updatedAt : undefined),
  };
}

function mapRowToVoce(row: VoceComputoRowDb): VoceComputo {
  const d = row.dati && typeof row.dati === 'object' ? row.dati : {};
  return normalizzaVoceComputo({
    ...(d as Partial<VoceComputo>),
    id: String(row.id),
    commessaId: String(row.commessa_id),
    codice:
      typeof row.codice === 'string'
        ? row.codice
        : (d.codice as string | undefined),
    descrizione:
      typeof row.descrizione === 'string'
        ? row.descrizione
        : (d.descrizione as string | undefined),
    unitaMisura:
      typeof row.unita_misura === 'string'
        ? row.unita_misura
        : (d.unitaMisura as string | undefined),
    quantita:
      row.quantita !== undefined && row.quantita !== null
        ? toNumber(row.quantita, 0)
        : (d.quantita as number | undefined),
    prezzoUnitario:
      row.prezzo_unitario !== undefined && row.prezzo_unitario !== null
        ? toNumber(row.prezzo_unitario, 0)
        : (d.prezzoUnitario as number | undefined),
    sicurezza:
      typeof row.sicurezza === 'boolean'
        ? row.sicurezza
        : Boolean(d.sicurezza ?? false),
    wbs: typeof row.wbs === 'string' ? row.wbs : (d.wbs as string | undefined),
  });
}

function mapRowToVerificaRai(row: VerificaRaiRowDb): VerificaRAI {
  const d = row.dati && typeof row.dati === 'object' ? row.dati : {};
  const supMq =
    row.superficie_mq !== undefined && row.superficie_mq !== null
      ? toNumber(row.superficie_mq, 0)
      : toNumber(d.superficieMq, 0);
  const supFinMq =
    row.superficie_finestra_mq !== undefined && row.superficie_finestra_mq !== null
      ? toNumber(row.superficie_finestra_mq, 0)
      : toNumber(d.superficieFinestraMq, 0);
  const raiVal =
    row.rai !== undefined && row.rai !== null
      ? toNumber(row.rai, 0)
      : supMq > 0
        ? Number((supFinMq / supMq).toFixed(4))
        : 0;
  const vmcVal =
    typeof row.vmc === 'boolean' ? row.vmc : Boolean(d.vmc ?? false);
  const esitoVal =
    typeof row.esito === 'boolean'
      ? row.esito
      : vmcVal
        ? raiVal >= 0.0625
        : raiVal >= 0.125;

  return {
    id: row.id ?? (typeof d.id === 'string' ? d.id : undefined),
    commessaId: String(row.commessa_id),
    vanoId:
      typeof row.vano_id === 'string'
        ? row.vano_id
        : typeof d.vanoId === 'string'
          ? d.vanoId
          : undefined,
    nomeVano:
      typeof row.nome_vano === 'string'
        ? row.nome_vano
        : typeof d.nomeVano === 'string'
          ? d.nomeVano
          : undefined,
    superficieMq: supMq,
    superficieFinestraMq: supFinMq,
    rai: raiVal,
    vmc: vmcVal,
    esito: esitoVal,
    note:
      typeof row.note === 'string'
        ? row.note
        : typeof d.note === 'string'
          ? d.note
          : undefined,
  };
}

export async function caricaDaSupabase(): Promise<SyncResult> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      error:
        'Client Supabase non configurato (verificare variabili VITE_SUPABASE_*).',
    };
  }

  try {
    const { data: commesseRows, error: errCommesse } = await client
      .from('commesse')
      .select('*')
      .order('updated_at', { ascending: false });

    if (errCommesse) {
      return { ok: false, error: errCommesse.message };
    }

    const commesse = (commesseRows ?? []).map((r) =>
      mapRowToCommessa(r as CommessaRowDb)
    );
    const commessaIds = commesse.map((c) => c.id);

    const vociByCommessa: Record<string, VoceComputo[]> = {};
    const verificheRaiByCommessa: Record<string, VerificaRAI[]> = {};

    for (const id of commessaIds) {
      vociByCommessa[id] = [];
      verificheRaiByCommessa[id] = [];
    }

    if (commessaIds.length > 0) {
      const { data: vociRows, error: errVoci } = await client
        .from('voci_computo')
        .select('*')
        .in('commessa_id', commessaIds);

      if (errVoci) {
        return { ok: false, error: errVoci.message };
      }

      for (const r of vociRows ?? []) {
        const voce = mapRowToVoce(r as VoceComputoRowDb);
        if (!vociByCommessa[voce.commessaId]) {
          vociByCommessa[voce.commessaId] = [];
        }
        vociByCommessa[voce.commessaId].push(voce);
      }

      const { data: raiRows, error: errRai } = await client
        .from('verifiche_rai')
        .select('*')
        .in('commessa_id', commessaIds);

      if (errRai) {
        return { ok: false, error: errRai.message };
      }

      for (const r of raiRows ?? []) {
        const verifica = mapRowToVerificaRai(r as VerificaRaiRowDb);
        if (!verificheRaiByCommessa[verifica.commessaId]) {
          verificheRaiByCommessa[verifica.commessaId] = [];
        }
        verificheRaiByCommessa[verifica.commessaId].push(verifica);
      }
    }

    return {
      ok: true,
      data: {
        commesse,
        vociByCommessa,
        verificheRaiByCommessa,
      },
    };
  } catch (e) {
    return {
      ok: false,
      error:
        e instanceof Error
          ? e.message
          : 'Errore imprevisto durante il caricamento.',
    };
  }
}

export const caricaStatoDaSupabase = caricaDaSupabase;

export async function salvaCommessaSuSupabase(
  commessa: Commessa,
  voci: VoceComputo[] = [],
  verificheRai: VerificaRAI[] = []
): Promise<SyncResult> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      error:
        'Client Supabase non configurato (verificare variabili VITE_SUPABASE_*).',
    };
  }

  try {
    const nowIso = new Date().toISOString();
    const vincoliSerialized = serializzaVincoliEDettagli(
      commessa.vincoli,
      commessa.dettagli
    );

    const commessaPayload: CommessaRowDb = {
      id: commessa.id,
      titolo: commessa.titolo,
      codice: commessa.codice ?? null,
      indirizzo: commessa.indirizzo ?? null,
      municipio: commessa.municipio ?? null,
      dati_catastali: commessa.datiCatastali ?? null,
      titolo_abilitativo: commessa.titoloAbilitativo ?? null,
      tessuto_prg: commessa.tessutoPrg ?? null,
      vincoli_dettagli: vincoliSerialized,
      dati: {
        ...commessa,
        updatedAt: nowIso,
      },
      updated_at: nowIso,
    };

    const { error: errCommessa } = await client
      .from('commesse')
      .upsert(commessaPayload, { onConflict: 'id' });

    if (errCommessa) {
      return { ok: false, error: errCommessa.message };
    }

    const vociNormalizzate = voci.map((v) =>
      normalizzaVoceComputo({ ...v, commessaId: commessa.id })
    );

    if (vociNormalizzate.length > 0) {
      const vociPayload: VoceComputoRowDb[] = vociNormalizzate.map((v) => ({
        id: v.id,
        commessa_id: commessa.id,
        codice: v.codice,
        descrizione: v.descrizione,
        unita_misura: v.unitaMisura,
        quantita: v.quantita,
        prezzo_unitario: v.prezzoUnitario,
        importo: v.importo,
        sicurezza: Boolean(v.sicurezza),
        wbs: v.wbs ?? 'GENERALE',
        dati: v as unknown as Record<string, unknown>,
        updated_at: nowIso,
      }));

      const { error: errVoci } = await client
        .from('voci_computo')
        .upsert(vociPayload, { onConflict: 'id' });

      if (errVoci) {
        return { ok: false, error: errVoci.message };
      }
    }

    const raiPayload: VerificaRaiRowDb[] = verificheRai
      .filter((r) => Boolean(r.id))
      .map((r) => ({
        id: r.id,
        commessa_id: commessa.id,
        vano_id: r.vanoId ?? null,
        nome_vano: r.nomeVano ?? null,
        superficie_mq: r.superficieMq,
        superficie_finestra_mq: r.superficieFinestraMq,
        rai: r.rai,
        vmc: Boolean(r.vmc),
        esito: Boolean(r.esito),
        note: r.note ?? null,
        dati: r as unknown as Record<string, unknown>,
        updated_at: nowIso,
      }));

    if (raiPayload.length > 0) {
      const { error: errRai } = await client
        .from('verifiche_rai')
        .upsert(raiPayload, { onConflict: 'id' });

      if (errRai) {
        return { ok: false, error: errRai.message };
      }
    }

    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      error:
        e instanceof Error
          ? e.message
          : 'Errore imprevisto durante il salvataggio.',
    };
  }
}

export async function sincronizzaCommessaSuSupabase(
  commessa: Commessa,
  voci: VoceComputo[] = [],
  verificheRai: VerificaRAI[] = []
): Promise<SyncResult> {
  return salvaCommessaSuSupabase(commessa, voci, verificheRai);
}

export async function eliminaVoceComputoSuSupabase(
  voceId: string
): Promise<SyncResult> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      error: 'Client Supabase non configurato.',
    };
  }

  try {
    const { error } = await client.from('voci_computo').delete().eq('id', voceId);
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      error:
        e instanceof Error
          ? e.message
          : "Errore durante l'eliminazione della voce.",
    };
  }
}