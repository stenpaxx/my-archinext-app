export interface VincoloDettaglio {
  tipo?: string;
  descrizione?: string;
  riferimento?: string;
  attivo?: boolean;
  [key: string]: unknown;
}

export interface VoceComputo {
  id: string;
  commessaId?: string;
  codice: string;
  descrizione: string;
  unitaMisura: string;
  quantita: number;
  prezzoUnitario: number;
  importo: number;
  wbs?: string;
  sicurezza?: boolean;
  [key: string]: unknown;
}

export interface Vano {
  id: string;
  commessaId?: string;
  nome: string;
  destinazioneUso: string;
  superficieMq: number;
  altezzaMediaM: number;
  volumeMc: number;
  superficieFinestrataMq: number;
  raiCalcolato: number;
  raiMinimo: number;
  conformeRai: boolean;
  note?: string;
  [key: string]: unknown;
}

export interface VerificaRAI {
  id: string;
  commessaId?: string;
  vanoId?: string;
  nomeVano: string;
  superficieMq: number;
  superficieFinestrataMq: number;
  rai: number;
  raiRichiesto: number;
  esito: 'conforme' | 'non_conforme' | 'verifica' | string;
  note?: string;
  [key: string]: unknown;
}

export interface Commessa {
  id: string;
  codice?: string;
  codiceCommessa?: string;
  titolo: string;
  indirizzo?: string;
  comune?: string;
  tipologia?: string;
  stato?: string;
  vincoli: string[];
  dettagli: VincoloDettaglio[];
  vociComputo: VoceComputo[];
  vani: Vano[];
  verificheRai: VerificaRAI[];
  updatedAt: string;
  [key: string]: unknown;
}

export function toNumberSafe(valore: unknown, fallback = 0): number {
  if (typeof valore === 'number') {
    return Number.isFinite(valore) ? valore : fallback;
  }
  if (typeof valore === 'string') {
    const pulito = valore
      .trim()
      .replace(/\s+/g, '')
      .replace(/€/g, '')
      .replace(/m²/gi, '')
      .replace(/mq/gi, '');
    if (!pulito) return fallback;
    const normalizzato =
      pulito.includes(',') && pulito.includes('.')
        ? pulito.replace(/\./g, '').replace(',', '.')
        : pulito.replace(',', '.');
    const parsed = Number(normalizzato);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function deserializzaVincoliEDettagli(input: unknown): {
  vincoli: string[];
  dettagli: VincoloDettaglio[];
} {
  let raw = input;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return { vincoli: [], dettagli: [] };
    try {
      raw = JSON.parse(trimmed) as unknown;
    } catch {
      const parti = trimmed
        .split(/[;,|\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      return {
        vincoli: parti,
        dettagli: parti.map((testo) => ({ descrizione: testo, attivo: true })),
      };
    }
  }

  if (Array.isArray(raw)) {
    const vincoli: string[] = [];
    const dettagli: VincoloDettaglio[] = [];

    for (const item of raw) {
      if (typeof item === 'string') {
        const testo = item.trim();
        if (testo) {
          vincoli.push(testo);
          dettagli.push({ descrizione: testo, attivo: true });
        }
      } else if (item && typeof item === 'object') {
        const obj = item as VincoloDettaglio;
        const label =
          typeof obj.descrizione === 'string' && obj.descrizione.trim()
            ? obj.descrizione.trim()
            : typeof obj.tipo === 'string' && obj.tipo.trim()
              ? obj.tipo.trim()
              : typeof obj.riferimento === 'string' && obj.riferimento.trim()
                ? obj.riferimento.trim()
                : '';
        if (label) {
          vincoli.push(label);
        }
        dettagli.push({
          ...obj,
          descrizione: label || obj.descrizione,
          attivo: typeof obj.attivo === 'boolean' ? obj.attivo : true,
        });
      }
    }

    return { vincoli, dettagli };
  }

  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const vincoli: string[] = [];
    const dettagli: VincoloDettaglio[] = [];

    for (const [chiave, valore] of Object.entries(obj)) {
      if (valore === true) {
        vincoli.push(chiave);
        dettagli.push({ tipo: chiave, descrizione: chiave, attivo: true });
      } else if (typeof valore === 'string' && valore.trim()) {
        const testo = `${chiave}: ${valore.trim()}`;
        vincoli.push(testo);
        dettagli.push({
          tipo: chiave,
          descrizione: valore.trim(),
          riferimento: valore.trim(),
          attivo: true,
        });
      } else if (valore && typeof valore === 'object') {
        const sub = deserializzaVincoliEDettagli(valore);
        vincoli.push(...sub.vincoli);
        dettagli.push(...sub.dettagli);
      }
    }

    return { vincoli, dettagli };
  }

  return { vincoli: [], dettagli: [] };
}

export function serializzaVincoliEDettagli(
  vincoliInput?: ReadonlyArray<string>,
  dettagliInput?: ReadonlyArray<VincoloDettaglio>
): {
  vincoli: string[];
  dettagli: VincoloDettaglio[];
  dettagliJson: string;
} {
  const { vincoli: vFromDettagli, dettagli: dNormalizzati } =
    deserializzaVincoliEDettagli(dettagliInput ?? []);

  const vEspliciti = Array.isArray(vincoliInput)
    ? vincoliInput
        .map((v) => (typeof v === 'string' ? v.trim() : String(v ?? '').trim()))
        .filter(Boolean)
    : [];

  const vincoli = Array.from(new Set([...vEspliciti, ...vFromDettagli]));
  const dettagli =
    dNormalizzati.length > 0
      ? dNormalizzati
      : vincoli.map((testo) => ({ descrizione: testo, attivo: true }));

  return {
    vincoli,
    dettagli,
    dettagliJson: JSON.stringify(dettagli),
  };
}

export function normalizzaVoceComputo(
  input: Partial<VoceComputo> & { id?: string } = {}
): VoceComputo {
  const dato = (input && typeof input === 'object' ? input : {}) as Record<
    string,
    unknown
  >;

  const quantita = toNumberSafe(
    dato.quantita ?? dato.qta ?? dato.qty ?? dato.misura,
    0
  );
  const prezzoUnitario = toNumberSafe(
    dato.prezzoUnitario ?? dato.prezzo_unitario ?? dato.prezzo ?? dato.tariffa,
    0
  );
  const importoEsplicito =
    dato.importo !== undefined && dato.importo !== null && dato.importo !== ''
      ? toNumberSafe(dato.importo, NaN)
      : NaN;

  const importoCalcolato = Number((quantita * prezzoUnitario).toFixed(2));
  const importo = Number.isFinite(importoEsplicito)
    ? Number(importoEsplicito.toFixed(2))
    : importoCalcolato;

  const id =
    typeof dato.id === 'string' && dato.id.trim().length > 0
      ? dato.id.trim()
      : `voce_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const codice =
    typeof dato.codice === 'string' && dato.codice.trim().length > 0
      ? dato.codice.trim()
      : typeof dato.articolo === 'string' && dato.articolo.trim().length > 0
        ? dato.articolo.trim()
        : 'VOCE';

  const descrizione =
    typeof dato.descrizione === 'string' && dato.descrizione.trim().length > 0
      ? dato.descrizione.trim()
      : typeof dato.titolo === 'string' && dato.titolo.trim().length > 0
        ? dato.titolo.trim()
        : 'Voce senza descrizione';

  const unitaMisura =
    typeof dato.unitaMisura === 'string' && dato.unitaMisura.trim().length > 0
      ? dato.unitaMisura.trim()
      : typeof dato.unita_misura === 'string' && dato.unita_misura.trim().length > 0
        ? dato.unita_misura.trim()
        : typeof dato.um === 'string' && dato.um.trim().length > 0
          ? dato.um.trim()
          : 'a corpo';

  const wbs =
    typeof dato.wbs === 'string' && dato.wbs.trim().length > 0
      ? dato.wbs.trim()
      : typeof dato.categoria === 'string' && dato.categoria.trim().length > 0
        ? dato.categoria.trim()
        : 'GENERALE';

  const sicurezza =
    typeof dato.sicurezza === 'boolean'
      ? dato.sicurezza
      : Boolean(dato.oneriSicurezza ?? dato.oneri_sicurezza ?? false);

  return {
    ...dato,
    id,
    commessaId:
      typeof dato.commessaId === 'string' ? dato.commessaId : undefined,
    codice,
    descrizione,
    unitaMisura,
    quantita,
    prezzoUnitario,
    importo,
    wbs,
    sicurezza,
  };
}

export function normalizzaVano(
  input: Partial<Vano> & { id?: string } = {}
): Vano {
  const dato = (input && typeof input === 'object' ? input : {}) as Record<
    string,
    unknown
  >;

  const superficieMq = toNumberSafe(
    dato.superficieMq ?? dato.superficie_mq ?? dato.superficie ?? dato.mq ?? dato.area,
    0
  );
  const altezzaMediaM = toNumberSafe(
    dato.altezzaMediaM ??
      dato.altezza_media_m ??
      dato.altezzaMedia ??
      dato.altezza_media ??
      dato.altezza ??
      dato.hMedia,
    2.7
  );
  const volumeEsplicito =
    dato.volumeMc !== undefined && dato.volumeMc !== null && dato.volumeMc !== ''
      ? toNumberSafe(dato.volumeMc, NaN)
      : dato.volume_mc !== undefined && dato.volume_mc !== null && dato.volume_mc !== ''
        ? toNumberSafe(dato.volume_mc, NaN)
        : NaN;

  const volumeMc = Number.isFinite(volumeEsplicito)
    ? Number(volumeEsplicito.toFixed(2))
    : Number((superficieMq * altezzaMediaM).toFixed(2));

  const superficieFinestrataMq = toNumberSafe(
    dato.superficieFinestrataMq ??
      dato.superficie_finestrata_mq ??
      dato.superficieFinestrata ??
      dato.finestreMq ??
      dato.infissiMq,
    0
  );

  const raiMinimo = toNumberSafe(
    dato.raiMinimo ?? dato.rai_minimo ?? dato.raiRichiesto ?? dato.rai_richiesto,
    0.125
  );

  const raiCalcolato =
    superficieMq > 0
      ? Number((superficieFinestrataMq / superficieMq).toFixed(4))
      : 0;

  const conformeRai =
    typeof dato.conformeRai === 'boolean'
      ? dato.conformeRai
      : raiCalcolato >= raiMinimo;

  const id =
    typeof dato.id === 'string' && dato.id.trim().length > 0
      ? dato.id.trim()
      : `vano_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const nome =
    typeof dato.nome === 'string' && dato.nome.trim().length > 0
      ? dato.nome.trim()
      : typeof dato.titolo === 'string' && dato.titolo.trim().length > 0
        ? dato.titolo.trim()
        : typeof dato.denominazione === 'string' &&
            dato.denominazione.trim().length > 0
          ? dato.denominazione.trim()
          : 'Vano';

  const destinazioneUso =
    typeof dato.destinazioneUso === 'string' &&
    dato.destinazioneUso.trim().length > 0
      ? dato.destinazioneUso.trim()
      : typeof dato.destinazione_uso === 'string' &&
          dato.destinazione_uso.trim().length > 0
        ? dato.destinazione_uso.trim()
        : typeof dato.uso === 'string' && dato.uso.trim().length > 0
          ? dato.uso.trim()
          : 'Residenziale';

  return {
    ...dato,
    id,
    commessaId:
      typeof dato.commessaId === 'string' ? dato.commessaId : undefined,
    nome,
    destinazioneUso,
    superficieMq,
    altezzaMediaM,
    volumeMc,
    superficieFinestrataMq,
    raiCalcolato,
    raiMinimo,
    conformeRai,
    note: typeof dato.note === 'string' ? dato.note : undefined,
  };
}