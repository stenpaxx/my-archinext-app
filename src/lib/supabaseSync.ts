import { supabase, isSupabaseNetworkError } from './supabase';
import {
  normalizzaVoceComputo,
  serializzaVincoliEDettagli,
  deserializzaVincoliEDettagli,
  type Commessa,
  type VerificaRAI,
} from './normalizers';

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
        console.error('Errore caricamento commesse Supabase:', errCommesse);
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
      console.error('Errore lettura verifiche RAI Supabase:', errRaiRead);
    }
    if (errVociRead && !isSupabaseNetworkError(errVociRead)) {
      console.error('Errore lettura voci computo Supabase:', errVociRead);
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
      console.error('Errore imprevisto caricamento Supabase:', err);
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

    const payloadCommessa = {
      id: commessa.id,
      user_id: user.id,
      codice_commessa: commessa.codiceCommessa,
      titolo: commessa.titolo,
      committente: commessa.committente,
      indirizzo: commessa.indirizzo,
      municipio: commessa.municipio,
      foglio: commessa.foglio,
      particella: commessa.particella,
      subalterno: commessa.subalterno,
      categoria_catastale: commessa.categoriaCatastale,
      zona_ntc: commessa.zonaNTC,
      vincoli_note: serializzaVincoliEDettagli(
        Boolean(commessa.vincoloSoprintendenza),
        commessa.dettagliProcedimento
      ),
      stato: commessa.stato,
      updated_at: new Date().toISOString(),
    };

    const { error: errUpsert } = await supabase
      .from('commesse')
      .upsert(payloadCommessa, { onConflict: 'id' });

    if (errUpsert) {
      if (!isSupabaseNetworkError(errUpsert)) {
        console.error('Errore salvataggio commessa Supabase:', errUpsert);
      }
      return false;
    }

    const raiFonte: VerificaRAI[] =
      Array.isArray(commessa.verificheRAI) && commessa.verificheRAI.length > 0
        ? commessa.verificheRAI
        : Array.isArray(vaniOverride)
          ? vaniOverride.map((v: any, i: number) => ({
              id: v?.id ?? `${commessa.id}-rai-${i}`,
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
      const raiPayload = raiFonte.map((v) => ({
        id: v.id,
        commessa_id: commessa.id,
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
          console.error('Errore salvataggio verifiche RAI:', errRaiUpsert);
        }
        return false;
      }

      const idsAttivi = raiPayload.map((r) => r.id);
      const { error: errRaiCleanup } = await supabase
        .from('verifiche_rai')
        .delete()
        .eq('commessa_id', commessa.id)
        .not('id', 'in', `(${idsAttivi.map((id) => `"${id}"`).join(',')})`);
      if (errRaiCleanup && !isSupabaseNetworkError(errRaiCleanup)) {
        console.error('Errore pulizia verifiche RAI rimosse:', errRaiCleanup);
      }
    } else if (Array.isArray(commessa.verificheRAI)) {
      const { error: errRaiDeleteAll } = await supabase
        .from('verifiche_rai')
        .delete()
        .eq('commessa_id', commessa.id);
      if (errRaiDeleteAll && !isSupabaseNetworkError(errRaiDeleteAll)) {
        console.error('Errore rimozione verifiche RAI:', errRaiDeleteAll);
      }
    }

    const vociFonte =
      Array.isArray(commessa.vociComputo) && commessa.vociComputo.length > 0
        ? commessa.vociComputo
        : Array.isArray(vociOverride)
          ? vociOverride
          : [];

    if (vociFonte.length > 0) {
      const vociPayload = vociFonte.map((rawVoce) => {
        const vc = normalizzaVoceComputo(rawVoce);
        return {
          id: vc.id,
          commessa_id: commessa.id,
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
          console.error('Errore salvataggio voci computo:', errVociUpsert);
        }
        return false;
      }

      const idsVociAttive = vociPayload.map((v) => v.id);
      const { error: errVociCleanup } = await supabase
        .from('voci_computo')
        .delete()
        .eq('commessa_id', commessa.id)
        .not('id', 'in', `(${idsVociAttive.map((id) => `"${id}"`).join(',')})`);
      if (errVociCleanup && !isSupabaseNetworkError(errVociCleanup)) {
        console.error('Errore pulizia voci computo rimosse:', errVociCleanup);
      }
    } else if (Array.isArray(commessa.vociComputo)) {
      const { error: errVociDeleteAll } = await supabase
        .from('voci_computo')
        .delete()
        .eq('commessa_id', commessa.id);
      if (errVociDeleteAll && !isSupabaseNetworkError(errVociDeleteAll)) {
        console.error('Errore rimozione voci computo:', errVociDeleteAll);
      }
    }

    return true;
  } catch (err) {
    if (!isSupabaseNetworkError(err)) {
      console.error('Errore imprevisto sincronizzazione Supabase:', err);
    }
    return false;
  }
}