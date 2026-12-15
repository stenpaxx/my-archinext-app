export interface VocePrezzarioLazio {
  codice: string;
  codicePrezzario: string;
  categoria: string;
  wbs: string;
  descrizione: string;
  unitaMisura: string;
  um: string;
  prezzoUnitario: number;
  sicurezza?: boolean;
}

export const prezzarioLazio: VocePrezzarioLazio[] = [
  {
    codice: 'RM23_A01.01.001',
    codicePrezzario: 'RM23_A01.01.001',
    categoria: 'Demolizioni e Rimozioni',
    wbs: 'Demolizioni e Rimozioni',
    descrizione: 'Demolizione di tavolato o tramezzatura in laterizio forato fino a spessore 12 cm, con trasporto a discarica',
    unitaMisura: 'mq',
    um: 'mq',
    prezzoUnitario: 18.5,
    sicurezza: false,
  },
  {
    codice: 'RM23_A01.02.004',
    codicePrezzario: 'RM23_A01.02.004',
    categoria: 'Demolizioni e Rimozioni',
    wbs: 'Demolizioni e Rimozioni',
    descrizione: 'Rimozione di pavimentazione interna in ceramica, gres o marmetta, con recupero o conferimento a discarica',
    unitaMisura: 'mq',
    um: 'mq',
    prezzoUnitario: 14.2,
    sicurezza: false,
  },
  {
    codice: 'RM23_B02.01.002',
    codicePrezzario: 'RM23_B02.01.002',
    categoria: 'Opere Murarie',
    wbs: 'Opere Murarie',
    descrizione: 'Realizzazione di tramezza in blocchi di laterizio forato spessore 8 cm con malta bastarda',
    unitaMisura: 'mq',
    um: 'mq',
    prezzoUnitario: 36.8,
    sicurezza: false,
  },
  {
    codice: 'RM23_C03.01.005',
    codicePrezzario: 'RM23_C03.01.005',
    categoria: 'Pavimenti e Rivestimenti',
    wbs: 'Pavimenti e Rivestimenti',
    descrizione: 'Fornitura e posa in opera di piastrelle in gres porcellanato per pavimenti interni, colla inclusa',
    unitaMisura: 'mq',
    um: 'mq',
    prezzoUnitario: 48.0,
    sicurezza: false,
  },
  {
    codice: 'RM23_D04.01.003',
    codicePrezzario: 'RM23_D04.01.003',
    categoria: 'Opere di Finitura',
    wbs: 'Opere di Finitura',
    descrizione: 'Tinteggiatura interna a due mani con idropittura traspirante su pareti e soffitti intonacati',
    unitaMisura: 'mq',
    um: 'mq',
    prezzoUnitario: 11.4,
    sicurezza: false,
  },
  {
    codice: 'RM23_S01.01.001',
    codicePrezzario: 'RM23_S01.01.001',
    categoria: 'Sicurezza Cantiere',
    wbs: 'Sicurezza Cantiere',
    descrizione: 'Apprestamento e mantenimento segnaletica, delimitazioni e protezioni di cantiere a norma',
    unitaMisura: 'a corpo',
    um: 'a corpo',
    prezzoUnitario: 450.0,
    sicurezza: true,
  },
];

export const PREZZARIO_LAZIO = prezzarioLazio;
export default prezzarioLazio;