export interface VoceComputo {
  id: string;
  codice: string;
  codicePrezzario?: string;
  descrizione: string;
  categoria: string;
  wbs?: string;
  unitaMisura: string;
  um?: string;
  quantita: number;
  prezzoUnitario: number;
  oneriSicurezza?: number;
  sicurezza?: boolean;
}

export interface DettagliProcedimento {
  ambitoCartaQualita?: string;
  prescrizioniCartaQualita?: string;
  tipoTutelaBeniCulturali?: string;
  attoSoprintendenza?: string;
  prescrizioniTutela?: string;
  impresaEsecutrice?: string;
  coordinatoreSicurezza?: string;
  titoloLegittimante?: string;
  aggiornamentoCatastale?: string;
  unitaRisultanti?: string;
  requisitiUnitaFrazionate?: string;
  oneriFrazionamento?: string;
  sulVolumeProgetto?: string;
  contributoCostruzione?: string;
  invarianzaIdraulica?: string;
  opereStrutturali?: string;
  variazioneSagomaProspetti?: string;
  [chiave: string]: unknown;
}

export interface VerificaRAI {
  id: string;
  nomeVano: string;
  destinazione: string;
  superficieUtile: number;
  superficieFinestrata: number;
  altezzaMedia: number;
  conforme: boolean;
  note?: string;
}

export interface Commessa {
  id: string;
  codiceCommessa: string;
  codice?: string;
  titolo: string;
  committente: string;
  indirizzo: string;
  municipio: string;
  foglio: string;
  particella: string;
  subalterno: string;
  categoriaCatastale: string;
  zonaNTC: string;
  vincoloSoprintendenza?: boolean;
  dettagliProcedimento?: DettagliProcedimento;
  stato: string;
  verificheRAI: VerificaRAI[];
  vociComputo: VoceComputo[];
}

export interface VoceComputoInput {
  id?: string;
  codice?: string;
  codicePrezzario?: string;
  descrizione?: string;
  categoria?: string;
  wbs?: string;
  categoria_wbs?: string;
  unitaMisura?: string;
  um?: string;
  unita_misura?: string;
  quantita?: number | string;
  prezzoUnitario?: number | string;
  prezzo?: number | string;
  prezzo_unitario?: number | string;
  oneriSicurezza?: number | string;
  sicurezza?: boolean;
  is_sicurezza_non_ribassabile?: boolean;
}

function toSafeNumber(val: unknown, fallback = 0): number {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : fallback;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return fallback;
    const normalized = trimmed
      .replace(/€/g, '')
      .replace(/\s+/g, '')
      .replace(/\.(?=\d{3}(?:,|$))/g, '')
      .replace(',', '.');
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function normalizzaVoceComputo(raw: VoceComputoInput): VoceComputo {
  const codice = raw.codice ?? raw.codicePrezzario ?? 'N/D';
  const categoria = raw.categoria ?? raw.wbs ?? raw.categoria_wbs ?? 'Opere Edili';
  const unitaMisura = raw.unitaMisura ?? raw.um ?? raw.unita_misura ?? 'cad';
  const prezzoUnitario = toSafeNumber(
    raw.prezzoUnitario ?? raw.prezzo ?? raw.prezzo_unitario,
    0
  );
  const quantita = toSafeNumber(raw.quantita, 0);
  const oneriSicurezza = toSafeNumber(raw.oneriSicurezza, 0);
  const sicurezza = Boolean(
    raw.sicurezza ?? raw.is_sicurezza_non_ribassabile ?? oneriSicurezza > 0
  );

  return {
    id: raw.id ?? `vc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    codice,
    codicePrezzario: raw.codicePrezzario ?? codice,
    descrizione: raw.descrizione ?? '',
    categoria,
    wbs: categoria,
    unitaMisura,
    um: unitaMisura,
    quantita,
    prezzoUnitario,
    oneriSicurezza,
    sicurezza,
  };
}

export function serializzaVincoliEDettagli(
  vincoloSoprintendenza: boolean,
  dettagli?: DettagliProcedimento
): string {
  return JSON.stringify({
    vincoloSoprintendenza,
    nota: vincoloSoprintendenza ? 'Vincolo D.Lgs 42/2004' : '',
    dettagliProcedimento: dettagli ?? {},
  });
}

export function deserializzaVincoliEDettagli(rawNote: unknown): {
  vincoloSoprintendenza: boolean;
  dettagliProcedimento?: DettagliProcedimento;
} {
  if (!rawNote) {
    return { vincoloSoprintendenza: false };
  }

  if (typeof rawNote === 'string') {
    const trimmed = rawNote.trim();
    if (!trimmed) {
      return { vincoloSoprintendenza: false };
    }
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed) as Record<string, unknown>;
        return {
          vincoloSoprintendenza: Boolean(parsed.vincoloSoprintendenza),
          dettagliProcedimento:
            (parsed.dettagliProcedimento as DettagliProcedimento | undefined) ?? undefined,
        };
      } catch {
        // Fallback testuale
      }
    }
    const nonVincolato = /^(nessun vincolo|no\b|assente\b)/i.test(trimmed);
    return {
      vincoloSoprintendenza: !nonVincolato,
    };
  }

  if (typeof rawNote === 'object') {
    const obj = rawNote as Record<string, unknown>;
    return {
      vincoloSoprintendenza: Boolean(obj.vincoloSoprintendenza),
      dettagliProcedimento:
        (obj.dettagliProcedimento as DettagliProcedimento | undefined) ?? undefined,
    };
  }

  return { vincoloSoprintendenza: false };
}