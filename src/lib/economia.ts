import {
  normalizzaVoceComputo,
  normalizzaVano,
  toNumberSafe,
  type VoceComputo,
  type Vano,
} from './normalizers';

export interface RiepilogoEconomico {
  totaleLavori: number;
  totaleSicurezza: number;
  totaleComputo: number;
  totaleComplessivo: number;
  superficieTotaleMq: number;
  numeroVoci: number;
  numeroVani: number;
  stimatoParametrico: boolean;
}

export const TARIFFA_LAVORI_MQ_DEFAULT = 280;
export const TARIFFA_SICUREZZA_MQ_DEFAULT = 25;

export function calcolaRiepilogoEconomico(
  vociRaw: ReadonlyArray<Partial<VoceComputo>> = [],
  vaniRaw: ReadonlyArray<Partial<Vano>> = [],
  options?: {
    tariffaLavoriMq?: number;
    tariffaSicurezzaMq?: number;
  }
): RiepilogoEconomico {
  const tariffaLavoriMq = toNumberSafe(
    options?.tariffaLavoriMq,
    TARIFFA_LAVORI_MQ_DEFAULT
  );
  const tariffaSicurezzaMq = toNumberSafe(
    options?.tariffaSicurezzaMq,
    TARIFFA_SICUREZZA_MQ_DEFAULT
  );

  const voci = (Array.isArray(vociRaw) ? vociRaw : []).map((v) =>
    normalizzaVoceComputo(v)
  );
  const vani = (Array.isArray(vaniRaw) ? vaniRaw : []).map((vn) =>
    normalizzaVano(vn)
  );

  const superficieTotaleMq = Number(
    vani.reduce((acc, vn) => acc + vn.superficieMq, 0).toFixed(2)
  );

  let totaleLavori = 0;
  let totaleSicurezza = 0;

  for (const voce of voci) {
    if (voce.sicurezza) {
      totaleSicurezza += voce.importo;
    } else {
      totaleLavori += voce.importo;
    }
  }

  totaleLavori = Number(totaleLavori.toFixed(2));
  totaleSicurezza = Number(totaleSicurezza.toFixed(2));
  const totaleComputo = Number((totaleLavori + totaleSicurezza).toFixed(2));

  let stimatoParametrico = false;
  let totaleComplessivo = totaleComputo;

  if (voci.length === 0 && superficieTotaleMq > 0) {
    stimatoParametrico = true;
    const lavoriStimati = Number(
      (superficieTotaleMq * tariffaLavoriMq).toFixed(2)
    );
    const sicurezzaStimata = Number(
      (superficieTotaleMq * tariffaSicurezzaMq).toFixed(2)
    );
    totaleLavori = lavoriStimati;
    totaleSicurezza = sicurezzaStimata;
    totaleComplessivo = Number((lavoriStimati + sicurezzaStimata).toFixed(2));
  }

  return {
    totaleLavori,
    totaleSicurezza,
    totaleComputo,
    totaleComplessivo,
    superficieTotaleMq,
    numeroVoci: voci.length,
    numeroVani: vani.length,
    stimatoParametrico,
  };
}

export function formattaEuro(valore: number): string {
  const sicuro = Number.isFinite(valore) ? valore : 0;
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(sicuro);
}