import { supabase, isSupabaseNetworkError } from './supabase';
import {
  normalizzaVoceComputo,
  serializzaVincoliEDettagli,
  deserializzaVincoliEDettagli,
  type Commessa,
  type VerificaRAI,
} from './normalizers';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function toDeterministicUuid(rawId: string, namespace = 'archinext'): string {
  const clean = String(rawId || '').trim();
  if (UUID_REGEX.test(clean)) return clean.toLowerCase();

  const source = `${namespace}:${clean || 'default'}`;
  const hashes = [0x811c9dc5, 0x01000193, 0x9e3779b9, 0x85ebca6b];

  for (let i = 0; i < source.length; i += 1) {
    const code = source.charCodeAt(i);
    for (let h = 0; h < 4; h += 1) {
      hashes[h] ^= code + h * 17;
      hashes[h] = Math.imul(hashes[h], 0x01000193) >>> 0;
    }
  }

  const hex = hashes.map((n) => n.toString(16).padStart(8, '0')).join('');
  const part1 = hex.slice(0, 8);
  const part2 = hex.slice(8, 12);
  const part3 = `4${hex.slice(13, 16)}`;
  const variantNibble = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  const part4 = `${variantNibble}${hex.slice(17, 20)}`;
  const part5 = hex.slice(20, 32);

  return `${part1}-${part2}-${part3}-${part4}-${part5}`;
}

export async function caricaDaSupabase(): Promise<Commessa[]> {
  try {
    const { data: authData, error: authErr } = await supabase.auth.getUser();
    if (authErr || !authData?.user) return [];
    const user = authData.user;

    const { data: commesseRows, error: errCommesse } = await supabase
      .from('commesse')
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false });

    if (errCommesse || !commesseRows) {
      if (!isSupabaseNetworkError(errCommesse)) {
        console.warn('Caricamento commesse Supabase non disponibile:', errCommesse?.message);
      }
      return [];
    }

    const commessaIds = commesseRows.map((c: any) => c.id);
    if (commessaIds.length === 0) return [];

    const [
      { data: raiRows, error: errRaiRead },
      { data: vociRows, error: errVociRead },
    ] = await Promise.all([
      supabase.from('verifiche_rai').select('*').in('commessa_id', commessaIds),
      supabase.from('voci_computo').select('*').in('commessa_id', commessaIds),
    ]);

    if (errRaiRead && !isSupabaseNetworkError(errRaiRead)) {
      console.warn('Lettura verifiche RAI Supabase:', errRaiRead.message);
    }
    if (errVociRead && !isSupabaseNetworkError(errVociRead)) {
      console.warn('Lettura voci computo Supabase:', errVociRead.message);
    }

    return commesseRows.map((r: any): Commessa => {
      const { vincoloSoprintendenza, dettagliProcedimento } = deserializzaVincoliEDettagli(
        r.vincoli_note
      );

      const verificheRAI: VerificaRAI[] = (raiRows || [])
        .filter((v: any) => v.commessa_id === r.id)
        .map((v: any) => ({
          id: v.id,
          nomeVano: v.nome_vano || '',
          destinazione: v.destinazione || 'Soggiorno',
          superficieUtile: Number(v.superficie_utile) || 0,
          superficieFinestrata: Number(v.superficie_finestrata) || 0,
          altezzaMedia: Number(v.altezza_media) || 0,
          conforme: Boolean(v.conforme),
          note: v.note || '',
        }));

      const vociComputo = (vociRows || [])
        .filter((v: any) => v.commessa_id === r.id)
        .map((v: any) =>
          normalizzaVoceComputo({
            id: v.id,
            codice: v.codice_prezzario,
            codicePrezzario: v.codice_prezzario,
            descrizione: v.descrizione,
            categoria: v.categoria_wbs,
            wbs: v.categoria_wbs,
            unitaMisura: v.unita_misura,
            um: v.unita_misura,
            quantita: v.quantita,
            prezzoUnitario: v.prezzo_unitario,
            sicurezza: Boolean(v.is_sicurezza_non_ribassabile),
          })
        );

      return {
        id: r.id,
        codiceCommessa: r.codice_commessa || '',
        titolo: r.titolo || '',
        committente: r.committente || '',
        indirizzo: r.indirizzo || '',
        municipio: r.municipio || 'Municipio I',
        foglio: r.foglio || '',
        particella: r.particella || '',
        subalterno: r.subalterno || '',
        categoriaCatastale: r.categoria_catastale || 'A/2',
        zonaNTC: r.zona_ntc || 'ZONA_3',
        vincoloSoprintendenza,
        dettagliProcedimento,
        stato: r.stato || 'In Corso',
        verificheRAI,
        vociComputo,
      };
    });
  } catch (err) {
    if (!isSupabaseNetworkError(err)) {
      console.warn('Errore imprevisto caricamento Supabase:', err);
    }
    return [];
  }
}

export async function sincronizzaCommessaSuSupabase(
  commessa: Commessa,
  vaniOverride?: any[],
  vociOverride?: any[]
): Promise<boolean> {
  try {
    const { data: authData, error: authErr } = await supabase.auth.getUser();
    if (authErr || !authData?.user) return false;
    const user = authData.user;

    const commessaDbId = toDeterministicUuid(commessa.id, `commessa-${user.id}`);

    const vincoliSerializzati = serializzaVincoliEDettagli(
      Boolean(commessa.vincoloSoprintendenza),
      commessa.dettagliProcedimento
    );
    const vincoliNoteTesto =
      typeof vincoliSerializzati === 'string'
        ? vincoliSerializzati
        : JSON.stringify(vincoliSerializzati);

    const payloadCommessa = {
      id: commessaDbId,
      user_id: user.id,
      codice_commessa: commessa.codiceCommessa || '',
      titolo: commessa.titolo || 'Nuova Commessa',
      committente: commessa.committente || '',
      indirizzo: commessa.indirizzo || '',
      municipio: commessa.municipio || 'Municipio I',
      foglio: commessa.foglio || '',
      particella: commessa.particella || '',
      subalterno: commessa.subalterno || '',
      categoria_catastale: commessa.categoriaCatastale || 'A/2',
      zona_ntc: commessa.zonaNTC || 'ZONA_3',
      vincoli_note: vincoliNoteTesto,
      stato: commessa.stato || 'In Corso',
      updated_at: new Date().toISOString(),
    };

    const { error: errUpsert } = await supabase
      .from('commesse')
      .upsert(payloadCommessa, { onConflict: 'id' });

    if (errUpsert) {
      // Fallback se on_conflict=id non è supportato sullo schema tabella
      const { data: esistente } = await supabase
        .from('commesse')
        .select('id')
        .eq('id', commessaDbId)
        .maybeSingle();

      if (esistente?.id) {
        const { id: _ignoreId, ...campiAggiornamento } = payloadCommessa;
        const { error: errUpdate } = await supabase
          .from('commesse')
          .update(campiAggiornamento)
          .eq('id', commessaDbId);
        if (errUpdate) {
          if (!isSupabaseNetworkError(errUpdate)) {
            console.warn('Salvataggio Supabase saltato (modalità locale attiva):', errUpdate.message);
          }
          return false;
        }
      } else {
        const { error: errInsert } = await supabase.from('commesse').insert(payloadCommessa);
        if (errInsert) {
          if (!isSupabaseNetworkError(errInsert)) {
            console.warn('Inserimento Supabase saltato (modalità locale attiva):', errInsert.message);
          }
          return false;
        }
      }
    }

    const raiFonte: VerificaRAI[] =
      Array.isArray(commessa.verificheRAI) && commessa.verificheRAI.length > 0
        ? commessa.verificheRAI
        : Array.isArray(vaniOverride)
          ? vaniOverride.map((v: any, i: number) => ({
              id: v?.id ?? `${commessaDbId}-rai-${i}`,
              nomeVano: v?.nomeVano ?? v?.nome ?? `Vano ${i + 1}`,
              destinazione: v?.destinazione ?? 'Soggiorno',
              superficieUtile: Number(
                v?.superficieUtile ?? v?.superficie ?? v?.superficieMq ?? v?.mq ?? 0
              ),
              superficieFinestrata: Number(
                v?.superficieFinestrata ?? v?.superfFinestrata ?? 0
              ),
              altezzaMedia: Number(v?.altezzaMedia ?? v?.altezza ?? 2.7),
              conforme: Boolean(v?.conforme ?? true),
              note: v?.note ?? '',
            }))
          : [];

    if (raiFonte.length > 0) {
      const raiPayload = raiFonte.map((v, idx) => ({
        id: toDeterministicUuid(String(v.id || `${commessaDbId}-rai-${idx}`), 'rai'),
        commessa_id: commessaDbId,
        nome_vano: v.nomeVano,
        destinazione: v.destinazione,
        superficie_utile: v.superficieUtile,
        superficie_finestrata: v.superficieFinestrata,
        altezza_media: v.altezzaMedia,
        conforme: v.conforme,
        note: v.note || '',
      }));

      const { error: errRaiUpsert } = await supabase
        .from('verifiche_rai')
        .upsert(raiPayload, { onConflict: 'id' });
      if (errRaiUpsert) {
        if (!isSupabaseNetworkError(errRaiUpsert)) {
          console.warn('Sync verifiche RAI:', errRaiUpsert.message);
        }
        return false;
      }

      const idsAttivi = raiPayload.map((r) => r.id);
      const { error: errRaiCleanup } = await supabase
        .from('verifiche_rai')
        .delete()
        .eq('commessa_id', commessaDbId)
        .not('id', 'in', `(${idsAttivi.map((id) => `"${id}"`).join(',')})`);
      if (errRaiCleanup && !isSupabaseNetworkError(errRaiCleanup)) {
        console.warn('Pulizia verifiche RAI:', errRaiCleanup.message);
      }
    } else if (Array.isArray(commessa.verificheRAI)) {
      const { error: errRaiDeleteAll } = await supabase
        .from('verifiche_rai')
        .delete()
        .eq('commessa_id', commessaDbId);
      if (errRaiDeleteAll && !isSupabaseNetworkError(errRaiDeleteAll)) {
        console.warn('Rimozione verifiche RAI:', errRaiDeleteAll.message);
      }
    }

    const vociFonte =
      Array.isArray(commessa.vociComputo) && commessa.vociComputo.length > 0
        ? commessa.vociComputo
        : Array.isArray(vociOverride)
          ? vociOverride
          : [];

    if (vociFonte.length > 0) {
      const vociPayload = vociFonte.map((rawVoce, idx) => {
        const vc = normalizzaVoceComputo(rawVoce);
        return {
          id: toDeterministicUuid(String(vc.id || `${commessaDbId}-voce-${idx}`), 'voce'),
          commessa_id: commessaDbId,
          codice_prezzario: vc.codicePrezzario || vc.codice,
          categoria_wbs: vc.wbs || vc.categoria,
          descrizione: vc.descrizione,
          unita_misura: vc.um || vc.unitaMisura,
          quantita: vc.quantita,
          prezzo_unitario: vc.prezzoUnitario,
          is_sicurezza_non_ribassabile: Boolean(
            vc.sicurezza || (vc.oneriSicurezza && vc.oneriSicurezza > 0)
          ),
        };
      });

      const { error: errVociUpsert } = await supabase
        .from('voci_computo')
        .upsert(vociPayload, { onConflict: 'id' });
      if (errVociUpsert) {
        if (!isSupabaseNetworkError(errVociUpsert)) {
          console.warn('Sync voci computo:', errVociUpsert.message);
        }
        return false;
      }

      const idsVociAttive = vociPayload.map((v) => v.id);
      const { error: errVociCleanup } = await supabase
        .from('voci_computo')
        .delete()
        .eq('commessa_id', commessaDbId)
        .not('id', 'in', `(${idsVociAttive.map((id) => `"${id}"`).join(',')})`);
      if (errVociCleanup && !isSupabaseNetworkError(errVociCleanup)) {
        console.warn('Pulizia voci computo:', errVociCleanup.message);
      }
    } else if (Array.isArray(commessa.vociComputo)) {
      const { error: errVociDeleteAll } = await supabase
        .from('voci_computo')
        .delete()
        .eq('commessa_id', commessaDbId);
      if (errVociDeleteAll && !isSupabaseNetworkError(errVociDeleteAll)) {
        console.warn('Rimozione voci computo:', errVociDeleteAll.message);
      }
    }

    return true;
  } catch (err) {
    if (!isSupabaseNetworkError(err)) {
      console.warn('Sincronizzazione Supabase non completata:', err);
    }
    return false;
  }
}