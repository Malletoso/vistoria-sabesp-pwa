import type {
  AreaInteresseAmbiental,
  Bioma,
  Coordenada,
  FiscalSnapshot,
  DestinoAguasCinzas,
  DestinoLodo,
  DistanciasCaptacao,
  ItemProtecaoSanitaria,
  NumeroEtapa,
  RespostaVerificacao,
  ResultadoColiformes,
  SimNaoVerificado,
  SinalMauFuncionamento,
  SituacaoLimpeza,
  TipoTratamentoAgua,
  SituacaoAutorizacao,
  SituacaoParecer,
  StatusVistoria,
  TipoCaptacao,
  TipoEfluente,
  TipoIntervencao,
  UsoAgua,
  Vistoria,
} from '../types';
import { SCHEMA_VERSION } from '../db/schema';
import { uuid } from '../lib/uuid';
import { fiscalVazio } from './fiscal';

// ---------------------------------------------------------------------------
// Rótulos
// ---------------------------------------------------------------------------

export const ETAPAS: { numero: NumeroEtapa; titulo: string; curto: string }[] = [
  { numero: 1, titulo: 'Identificação', curto: 'Identificação' },
  { numero: 2, titulo: 'Localização e caracterização ambiental', curto: 'Localização' },
  { numero: 3, titulo: 'Captação de água', curto: 'Captação' },
  { numero: 4, titulo: 'Utilização da água e fluxograma', curto: 'Utilização' },
  { numero: 5, titulo: 'Lançamento de efluentes', curto: 'Efluentes' },
];

export const LABEL_STATUS: Record<StatusVistoria, string> = {
  rascunho: 'Rascunho',
  concluida: 'Concluída',
};

export const LABEL_TIPO_CAPTACAO: Record<TipoCaptacao, string> = {
  'poco-tubular': 'Poço tubular profundo',
  'poco-raso': 'Poço raso (cacimba / escavado)',
  nascente: "Nascente (mina d'água)",
  superficial: 'Captação superficial (rio, córrego, represa)',
  outro: 'Outro',
};

export const LABEL_USO: Record<UsoAgua, string> = {
  'consumo-humano': 'Consumo humano',
  'dessedentacao-animal': 'Dessedentação animal',
  irrigacao: 'Irrigação',
  limpeza: 'Limpeza / higienização',
  outro: 'Outro',
};

export const LABEL_TIPO_EFLUENTE: Record<TipoEfluente, string> = {
  'fossa-filtro-sumidouro': 'Fossa séptica + filtro anaeróbio + sumidouro',
  biodigestor: 'Biodigestor',
  'vala-infiltracao': 'Vala de infiltração',
  'lancamento-irregular': 'Lançamento irregular (in natura)',
  outro: 'Outro',
};

export const LABEL_BIOMA: Record<Exclude<Bioma, ''>, string> = {
  'mata-atlantica': 'Mata Atlântica',
  cerrado: 'Cerrado',
  amazonia: 'Amazônia',
  caatinga: 'Caatinga',
  pampa: 'Pampa',
  pantanal: 'Pantanal',
};

export const LABEL_AREA_INTERESSE: Record<AreaInteresseAmbiental, string> = {
  app: 'APP – Área de Preservação Permanente',
  'reserva-legal': 'Reserva Legal',
  'unidade-conservacao': 'Unidade de Conservação',
  manancial: 'Área de proteção de mananciais',
  varzea: 'Várzea / área úmida',
  nascente: 'Nascente no imóvel',
  outro: 'Outra',
};

export const LABEL_INTERVENCAO: Record<TipoIntervencao, string> = {
  app: 'Intervenção em APP',
  'curso-hidrico': 'Intervenção em curso hídrico (travessia, canalização, barramento…)',
  'lancamento-corpo-hidrico': 'Lançamento de efluentes em corpo hídrico',
  'supressao-vegetacao': 'Supressão de vegetação nativa',
  outro: 'Outra',
};

export const LABEL_AUTORIZACAO: Record<SituacaoAutorizacao, string> = {
  sim: 'Sim, possui',
  'em-analise': 'Protocolada / em análise',
  nao: 'Não possui',
};

export const LABEL_RESPOSTA: Record<RespostaVerificacao, string> = { sim: 'Sim', nao: 'Não', na: 'N/A' };

export const LABEL_PROTECAO: Record<ItemProtecaoSanitaria, string> = {
  laje: 'Laje de proteção sanitária',
  tampa: 'Tampa vedada / caixa de captação fechada',
  cercamento: 'Área cercada (sem acesso de animais)',
  vedacaoAnular: 'Vedação do espaço anular (cimentação)',
  montante: 'Captação a montante das fontes de contaminação',
  drenagem: 'Desvio de enxurrada / drenagem superficial',
};

export const LABEL_DISTANCIA: Record<Exclude<keyof DistanciasCaptacao, 'outraFonte' | 'outraFonteM'>, string> = {
  fossaM: 'Fossa séptica / biodigestor',
  sumidouroM: 'Sumidouro / vala de infiltração',
  criacaoAnimalM: 'Criação animal (curral, pocilga, esterqueira)',
  agrotoxicoCombustivelM: 'Depósito de agrotóxico / combustível',
};

export const LABEL_TRATAMENTO: Record<TipoTratamentoAgua, string> = {
  cloracao: 'Cloração (clorador / hipoclorito)',
  filtro: 'Filtro',
  fervura: 'Fervura',
  outro: 'Outro',
};

export const LABEL_COLIFORMES: Record<ResultadoColiformes, string> = {
  ausencia: 'Ausência',
  presenca: 'Presença',
};

export const LABEL_AGUAS_CINZAS: Record<DestinoAguasCinzas, string> = {
  'mesmo-sistema': 'Mesmo sistema do esgoto (fossa / biodigestor)',
  'sistema-proprio': 'Sistema próprio (vala, círculo de bananeiras…)',
  'ceu-aberto': 'Lançadas a céu aberto',
  outro: 'Outro',
};

export const LABEL_SINAIS: Record<SinalMauFuncionamento, string> = {
  extravasamento: 'Extravasamento',
  odor: 'Odor',
  afloramento: 'Afloramento de esgoto no solo',
  vetores: 'Vetores (moscas, mosquitos, ratos)',
  outro: 'Outro',
};

export const LABEL_SIM_NAO_VERIFICADO: Record<SimNaoVerificado, string> = {
  sim: 'Sim',
  nao: 'Não',
  'nao-verificado': 'Não verificado',
};

export const LABEL_LIMPEZA: Record<SituacaoLimpeza, string> = {
  sim: 'Já foi limpa',
  nunca: 'Nunca foi limpa',
  'nao-sabe': 'Não sabe informar',
};

export const LABEL_DESTINO_LODO: Record<DestinoLodo, string> = {
  'limpa-fossa': 'Caminhão limpa-fossa',
  outro: 'Outro',
  'nao-sabe': 'Não sabe informar',
};

/** Sistemas com tanque que precisa de limpeza periódica. */
export const TIPOS_COM_LIMPEZA: readonly TipoEfluente[] = ['fossa-filtro-sumidouro', 'biodigestor'];

export const LABEL_SITUACAO: Record<SituacaoParecer, string> = {
  conforme: 'Conforme',
  'conforme-ressalvas': 'Conforme com ressalvas',
  'nao-conforme': 'Não conforme',
};

// ---------------------------------------------------------------------------
// Fábricas
// ---------------------------------------------------------------------------

export function hojeISO(d = new Date()): string {
  const z = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export function coordenadaVazia(): Coordenada {
  return {
    latitude: null,
    longitude: null,
    latitudeGMS: '',
    longitudeGMS: '',
    precisaoMetros: null,
    altitudeMetros: null,
    origem: 'manual',
    capturadaEm: null,
  };
}

export function novaVistoria(fiscal?: FiscalSnapshot): Vistoria {
  const agora = new Date().toISOString();
  return {
    id: uuid(),
    schemaVersion: SCHEMA_VERSION,
    status: 'rascunho',
    dataVistoria: hojeISO(),
    etapaAtual: 1,
    criadoEm: agora,
    atualizadoEm: agora,
    concluidaEm: null,
    etapa1: {
      fiscal: fiscal ? { ...fiscal } : fiscalVazio(),
      contratadaId: null,
      responsavelTecnicoId: null,
      proprietario: { nome: '', cpfCnpj: '', telefone: '', endereco: '', municipio: '' },
      moradores: null,
      artProjeto: '',
      artExecucao: '',
    },
    etapa2: {
      coordenada: coordenadaVazia(),
      referenciaRural: '',
      bioma: '',
      cursoHidricoProximo: null,
      cursoHidricoDistanciaM: null,
      cursoHidricoNome: '',
      areasInteresseAmbiental: [],
      intervencao: { ocorre: null, tipos: [], tipoOutroDescricao: '', autorizacaoCetesb: null, numeroAutorizacao: '' },
      observacoes: '',
    },
    etapa3: {
      tipo: null,
      tipoOutroDescricao: '',
      possuiOutorga: null,
      codigoSpAguas: '',
      protecao: { laje: null, tampa: null, cercamento: null, vedacaoAnular: null, montante: null, drenagem: null },
      distancias: {
        fossaM: null,
        sumidouroM: null,
        criacaoAnimalM: null,
        agrotoxicoCombustivelM: null,
        outraFonte: '',
        outraFonteM: null,
      },
      reservatorio: { possui: null, material: '', tampado: null, ultimaLimpeza: '' },
      condicoesTecnicas: '',
      fotos: [],
    },
    etapa4: {
      usos: [],
      usoOutroDescricao: '',
      consumoHumano: {
        tratada: null,
        tratamentos: [],
        tratamentoOutro: '',
        analiseRealizada: null,
        analiseData: '',
        analiseLaboratorio: '',
        coliformes: null,
        analiseObservacao: '',
      },
      fluxograma: { pngDataUrl: null, strokesJson: null },
    },
    etapa5: {
      tipo: null,
      tipoOutroDescricao: '',
      aguasCinzas: null,
      aguasCinzasDescricao: '',
      sinaisMauFuncionamento: null,
      sinais: [],
      sinaisOutro: '',
      soloEncharcado: null,
      limpeza: null,
      limpezaData: '',
      destinoLodo: null,
      destinoLodoOutro: '',
      condicoesOperacionais: '',
      distanciasRelevantes: '',
      fotos: [],
    },
    parecer: { situacao: null, conclusao: '', recomendacoes: '' },
  };
}

export function tituloVistoria(v: Vistoria): string {
  return v.etapa1.proprietario.nome.trim() || 'Proprietário não informado';
}

// ---------------------------------------------------------------------------
// Validação
// ---------------------------------------------------------------------------

export interface Pendencia {
  etapa: NumeroEtapa | 'parecer';
  nivel: 'erro' | 'aviso';
  mensagem: string;
}

/** O destino dos efluentes infiltra no solo (sumidouro / vala)? */
function e5TemInfiltracao(v: Vistoria): boolean {
  return v.etapa5.tipo === 'fossa-filtro-sumidouro' || v.etapa5.tipo === 'vala-infiltracao';
}

export function validarVistoria(v: Vistoria): Pendencia[] {
  const p: Pendencia[] = [];
  const add = (etapa: Pendencia['etapa'], nivel: Pendencia['nivel'], mensagem: string) =>
    p.push({ etapa, nivel, mensagem });
  const vazio = (s: string) => !s.trim();

  const e1 = v.etapa1;
  if (vazio(e1.fiscal.nome)) add(1, 'erro', 'Fiscal não identificado (preencha o Perfil do Fiscal).');
  if (!v.dataVistoria) add(1, 'erro', 'Informe a data da vistoria.');
  if (!e1.contratadaId) add(1, 'erro', 'Selecione a contratada.');
  if (!e1.responsavelTecnicoId) add(1, 'erro', 'Selecione o responsável técnico.');
  if (vazio(e1.proprietario.nome)) add(1, 'erro', 'Informe o nome do proprietário.');
  if (vazio(e1.proprietario.municipio)) add(1, 'aviso', 'Município não informado.');
  if (e1.moradores === null) add(1, 'aviso', 'Informe o número de moradores do imóvel.');
  if (vazio(e1.artProjeto)) add(1, 'aviso', 'ART de projeto não informada.');
  if (vazio(e1.artExecucao)) add(1, 'aviso', 'ART de execução não informada.');

  const e2 = v.etapa2;
  if (e2.coordenada.latitude === null || e2.coordenada.longitude === null) {
    add(2, 'erro', 'Coordenadas geográficas não informadas.');
  }
  if (vazio(e2.referenciaRural)) add(2, 'aviso', 'Referência de acesso não informada.');
  if (!e2.bioma) add(2, 'aviso', 'Bioma não informado.');
  if (e2.cursoHidricoProximo === null) add(2, 'aviso', 'Informe se há curso hídrico próximo.');
  if (e2.cursoHidricoProximo === true && e2.cursoHidricoDistanciaM === null) {
    add(2, 'aviso', 'Informe a distância até o curso hídrico.');
  }
  const int = e2.intervencao;
  if (int.ocorre === null) {
    add(2, 'aviso', 'Informe se há intervenção em APP, curso hídrico ou lançamento de efluentes.');
  } else if (int.ocorre) {
    if (int.tipos.length === 0) add(2, 'aviso', 'Indique o tipo de intervenção.');
    if (int.tipos.includes('outro') && vazio(int.tipoOutroDescricao)) add(2, 'aviso', 'Descreva a outra intervenção.');
    if (!int.autorizacaoCetesb) add(2, 'aviso', 'Informe se há autorização da CETESB para a intervenção.');
    else if (int.autorizacaoCetesb !== 'nao' && vazio(int.numeroAutorizacao)) {
      add(2, 'aviso', 'Informe o nº da autorização / processo CETESB.');
    }
  }

  const e3 = v.etapa3;
  if (!e3.tipo) add(3, 'erro', 'Selecione o tipo de captação.');
  if (e3.tipo === 'outro' && vazio(e3.tipoOutroDescricao)) add(3, 'aviso', 'Descreva o tipo de captação.');
  if (e3.possuiOutorga === null) add(3, 'aviso', 'Informe se a captação possui outorga.');
  if (e3.possuiOutorga === true && vazio(e3.codigoSpAguas)) add(3, 'aviso', 'Informe o código da outorga no SP Águas.');
  if (Object.values(e3.protecao).some((r) => r === null)) add(3, 'aviso', 'Complete a verificação da proteção sanitária da captação.');
  if (e5TemInfiltracao(v) && e3.distancias.sumidouroM === null) {
    add(3, 'aviso', 'Informe a distância da captação ao sumidouro / vala de infiltração.');
  }
  if (e3.reservatorio.possui === null) add(3, 'aviso', 'Informe se há reservatório.');
  if (e3.reservatorio.possui === true && e3.reservatorio.tampado === null) add(3, 'aviso', 'Informe se o reservatório é tampado.');
  if (e3.fotos.length === 0) add(3, 'aviso', 'Nenhuma foto da captação.');
  if (e3.fotos.some((f) => vazio(f.legenda))) add(3, 'aviso', 'Há fotos da captação sem legenda.');

  const e4 = v.etapa4;
  if (e4.usos.length === 0) add(4, 'erro', 'Selecione ao menos um uso da água.');
  if (e4.usos.includes('outro') && vazio(e4.usoOutroDescricao)) add(4, 'aviso', 'Descreva o outro uso.');
  if (!e4.fluxograma.pngDataUrl) add(4, 'aviso', 'Fluxograma não desenhado.');
  if (e4.usos.includes('consumo-humano')) {
    const ch = e4.consumoHumano;
    if (ch.tratada === null) add(4, 'aviso', 'Informe se a água para consumo humano recebe tratamento.');
    if (ch.tratada === true && ch.tratamentos.length === 0) add(4, 'aviso', 'Indique o tipo de tratamento da água.');
    if (ch.analiseRealizada === null) add(4, 'aviso', 'Informe se há análise de qualidade da água.');
    if (ch.analiseRealizada === true && ch.coliformes === null) add(4, 'aviso', 'Informe o resultado de coliformes / E. coli.');
  }

  const e5 = v.etapa5;
  if (!e5.tipo) add(5, 'erro', 'Selecione o tipo de lançamento de efluentes.');
  if (e5.tipo === 'outro' && vazio(e5.tipoOutroDescricao)) add(5, 'aviso', 'Descreva o tipo de lançamento.');
  if (e5.tipo === 'lancamento-irregular' && vazio(e5.condicoesOperacionais)) {
    add(5, 'aviso', 'Lançamento irregular: descreva a situação nas condições operacionais.');
  }
  if (e5.aguasCinzas === null) add(5, 'aviso', 'Informe o destino das águas cinzas.');
  if (e5.sinaisMauFuncionamento === null) add(5, 'aviso', 'Informe se há sinais de mau funcionamento.');
  if (e5.sinaisMauFuncionamento === true && e5.sinais.length === 0) add(5, 'aviso', 'Indique os sinais de mau funcionamento.');
  if (e5.soloEncharcado === null) add(5, 'aviso', 'Informe se o solo é encharcado / lençol freático raso.');
  if (e5.tipo && TIPOS_COM_LIMPEZA.includes(e5.tipo)) {
    if (e5.limpeza === null) add(5, 'aviso', 'Informe se o tanque já foi limpo (esgotamento).');
    if (e5.limpeza === 'sim' && e5.destinoLodo === null) add(5, 'aviso', 'Informe o destino do lodo.');
  }
  if (e5.fotos.length === 0) add(5, 'aviso', 'Nenhuma foto do sistema de efluentes.');
  if (e5.fotos.some((f) => vazio(f.legenda))) add(5, 'aviso', 'Há fotos de efluentes sem legenda.');

  const par = v.parecer;
  if (!par.situacao) add('parecer', 'erro', 'Indique a situação no parecer técnico.');
  if (vazio(par.conclusao)) add('parecer', 'aviso', 'Conclusão do parecer não redigida.');
  if (par.situacao && par.situacao !== 'conforme' && vazio(par.recomendacoes)) {
    add('parecer', 'aviso', 'Situação com ressalvas/não conforme: registre as recomendações.');
  }

  return p;
}

export function etapaCompleta(pendencias: Pendencia[], etapa: NumeroEtapa): boolean {
  return !pendencias.some((x) => x.etapa === etapa && x.nivel === 'erro');
}
