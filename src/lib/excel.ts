import * as XLSX from 'xlsx';
import { normalizzaVoceComputo, type Commessa, type VoceComputo } from './normalizers';
import { useAppStore } from './store';

export function esportaComputoExcel(commessa: Commessa, vociOverride?: VoceComputo[]): void {
  const codiceCommessa =
    (commessa as Commessa & { codice?: string }).codiceCommessa ||
    (commessa as Commessa & { codice?: string }).codice ||
    '';

  let sorgenteVoci: VoceComputo[] = vociOverride ?? commessa.vociComputo ?? [];
  if ((!sorgenteVoci || sorgenteVoci.length === 0) && commessa?.id) {
    try {
      const storeVoci = (useAppStore.getState?.() as { voci?: Record<string, unknown[]> } | undefined)
        ?.voci?.[commessa.id];
      if (Array.isArray(storeVoci) && storeVoci.length > 0) {
        sorgenteVoci = storeVoci as VoceComputo[];
      }
    } catch {
      // ignora se lo store non è accessibile
    }
  }

  const vociNormalizzate = sorgenteVoci.map((rawVoce) => {
    const vc = normalizzaVoceComputo(rawVoce);
    const importo = Number((vc.quantita * vc.prezzoUnitario).toFixed(2));
    return {
      codice: vc.codicePrezzario || vc.codice,
      categoriaWbs: vc.wbs || vc.categoria,
      descrizione: vc.descrizione,
      um: vc.um || vc.unitaMisura,
      quantita: vc.quantita,
      prezzoUnitario: vc.prezzoUnitario,
      importo,
      sicurezza: vc.sicurezza ? 'SI' : 'NO',
    };
  });

  const totaleLavori = Number(
    vociNormalizzate.reduce((acc, r) => acc + r.importo, 0).toFixed(2)
  );
  const totaleSicurezza = Number(
    vociNormalizzate
      .filter((r) => r.sicurezza === 'SI')
      .reduce((acc, r) => acc + r.importo, 0)
      .toFixed(2)
  );
  const totaleComplessivo = Number((totaleLavori + totaleSicurezza).toFixed(2));

  const righeFoglio = [
    {
      Codice: 'COMMESSA',
      Categoria_WBS: codiceCommessa,
      Descrizione: `${commessa.titolo || ''} - ${commessa.indirizzo || ''}`.trim(),
      UM: '',
      Quantita: '',
      Prezzo_Unitario: '',
      Importo: '',
      Sicurezza: '',
    },
    {
      Codice: '',
      Categoria_WBS: '',
      Descrizione: '',
      UM: '',
      Quantita: '',
      Prezzo_Unitario: '',
      Importo: '',
      Sicurezza: '',
    },
    ...vociNormalizzate.map((v) => ({
      Codice: v.codice,
      Categoria_WBS: v.categoriaWbs,
      Descrizione: v.descrizione,
      UM: v.um,
      Quantita: v.quantita,
      Prezzo_Unitario: v.prezzoUnitario,
      Importo: v.importo,
      Sicurezza: v.sicurezza,
    })),
    {
      Codice: '',
      Categoria_WBS: '',
      Descrizione: '',
      UM: '',
      Quantita: '',
      Prezzo_Unitario: '',
      Importo: '',
      Sicurezza: '',
    },
    {
      Codice: 'TOTALE',
      Categoria_WBS: 'Computo Metrico',
      Descrizione: 'Totale voci computo',
      UM: 'EUR',
      Quantita: '',
      Prezzo_Unitario: '',
      Importo: totaleLavori,
      Sicurezza: '',
    },
    {
      Codice: 'SICUREZZA',
      Categoria_WBS: 'Oneri Sicurezza (SI)',
      Descrizione: 'Subtotale voci marcate SI',
      UM: 'EUR',
      Quantita: '',
      Prezzo_Unitario: '',
      Importo: totaleSicurezza,
      Sicurezza: 'SI',
    },
    {
      Codice: 'COMPLESSIVO',
      Categoria_WBS: 'Totale Complessivo',
      Descrizione: 'Computo + Sicurezza',
      UM: 'EUR',
      Quantita: '',
      Prezzo_Unitario: '',
      Importo: totaleComplessivo,
      Sicurezza: '',
    },
  ];

  const foglio = XLSX.utils.json_to_sheet(righeFoglio);
  foglio['!cols'] = [
    { wch: 18 },
    { wch: 24 },
    { wch: 52 },
    { wch: 8 },
    { wch: 12 },
    { wch: 16 },
    { wch: 16 },
    { wch: 12 },
  ];

  const cartella = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(cartella, foglio, 'Computo Metrico');

  const nomeFilePulito = (codiceCommessa || commessa.titolo || 'computo_metrico')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');

  XLSX.writeFile(cartella, `${nomeFilePulito || 'computo_metrico'}.xlsx`);
}