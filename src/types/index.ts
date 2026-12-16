/** Data/hora em ISO 8601 (ex.: 2026-12-15T13:45:00.000Z). */
export type ISODateString = string;
/** Data local no formato AAAA-MM-DD (valor de <input type="date">). */
export type DataLocal = string;

export type StatusVistoria = 'rascunho' | 'concluida';
export type OrigemCoordenada = 'gps' | 'manual';
export type ConselhoProfissional = 'CREA' | 'CFT' | 'CRQ' | 'CAU' | 'outro';
export type NumeroEtapa = 1 | 2 | 3 | 4 | 5;

// ---------------------------------------------------------------------------
// Cadastros
// ---------------------------------------------------------------------------

/** Registro único por dispositivo (id fixo 'perfil'). */
export interface FiscalProfile {
  id: 'perfil';
  nome: string;
  matricula: string;
  cargo: string;
  unidade: string;
  email: string;
  telefone: string;
  atualizadoEm: ISODateString;
}

/** Cópia dos dados do fiscal gravada na vistoria (o relatório não muda se o perfil mudar depois). */
export type FiscalSnapshot = Omit<FiscalProfile, 'id' | 'atualizadoEm'>;

export interface Contratada {
  id: string;
  razaoSocial: string;
  cnpj: string;
  numeroContrato: string;
  telefone: string;
  email: string;
  criadoEm: ISODateString;
  atualizadoEm: ISODateString;
}

export interface ResponsavelTecnico {
  id: string;
  nome: string;
  conselho: ConselhoProfissional;
  registro: string;
  contratadaId: string | null;
  telefone: string;
  email: string;
  criadoEm: ISODateString;
  atualizadoEm: ISODateString;
}

/** Cabeçalho do relatório (registro único por dispositivo, store `configuracoes`). */
export interface ConfiguracaoRelatorio {
  id: 'relatorio';
  /** PNG em data URL, já redimensionado. */
  logoDataUrl: string | null;
  cabecalhoLinha1: string;
  cabecalhoLinha2: string;
  atualizadoEm: ISODateString;
}

// ---------------------------------------------------------------------------
// Vistoria
// ---------------------------------------------------------------------------

export interface Proprietario {
  nome: string;
  cpfCnpj: string;
  telefone: string;
  endereco: string;
  municipio: string;
}

export interface Coordenada {
  /** Graus decimais (negativo = Sul). */
  latitude: number | null;
  /** Graus decimais (negativo = Oeste). */
  longitude: number | null;
  /** Calculado a partir do decimal, ex.: 23°32'51,00" S */
  latitudeGMS: string;
  longitudeGMS: string;
  precisaoMetros: number | null;
  altitudeMetros: number | null;
  origem: OrigemCoordenada;
  capturadaEm: ISODateString | null;
}

/** Metadados da foto (ficam dentro da vistoria). O binário fica na store `fotos`, referenciado por blobRef. */
export interface Foto {
  id: string;
  blobRef: string;
  legenda: string;
  largura: number;
  altura: number;
  tamanhoBytes: number;
  mimeType: string;
  criadaEm: ISODateString;
}

/** Registro da store `fotos`. */
export interface FotoBlob {
  id: string;
  blob: Blob;
  mimeType: string;
  criadaEm: ISODateString;
}

export type TipoCaptacao = 'poco-tubular' | 'poco-raso' | 'nascente' | 'superficial' | 'outro';
export type UsoAgua = 'consumo-humano' | 'dessedentacao-animal' | 'irrigacao' | 'limpeza' | 'outro';
export type TipoEfluente =
  | 'fossa-filtro-sumidouro'
  | 'biodigestor'
  | 'vala-infiltracao'
  | 'lancamento-irregular'
  | 'outro';
export type Bioma = '' | 'mata-atlantica' | 'cerrado' | 'amazonia' | 'caatinga' | 'pampa' | 'pantanal';
export type AreaInteresseAmbiental =
  | 'app'
  | 'reserva-legal'
  | 'unidade-conservacao'
  | 'manancial'
  | 'varzea'
  | 'nascente'
  | 'outro';

export interface Identificacao {
  fiscal: FiscalSnapshot;
  contratadaId: string | null;
  responsavelTecnicoId: string | null;
  proprietario: Proprietario;
  /** schema v5: moradores permanentes do imóvel. */
  moradores: number | null;
  artProjeto: string;
  artExecucao: string;
}

export interface LocalizacaoAmbiental {
  coordenada: Coordenada;
  referenciaRural: string;
  bioma: Bioma;
  cursoHidricoProximo: boolean | null;
  cursoHidricoDistanciaM: number | null;
  cursoHidricoNome: string;
  areasInteresseAmbiental: AreaInteresseAmbiental[];
  /** schema v4 */
  intervencao: IntervencaoAmbiental;
  observacoes: string;
}

export type TipoIntervencao = 'app' | 'curso-hidrico' | 'lancamento-corpo-hidrico' | 'supressao-vegetacao' | 'outro';
export type SituacaoAutorizacao = 'sim' | 'em-analise' | 'nao';

/** Intervenção em APP / curso hídrico / lançamento de efluente e a autorização da CETESB (schema v4). */
export interface IntervencaoAmbiental {
  /** O sistema envolve intervenção? (null = não informado) */
  ocorre: boolean | null;
  tipos: TipoIntervencao[];
  tipoOutroDescricao: string;
  autorizacaoCetesb: SituacaoAutorizacao | null;
  /** Nº da autorização ou do processo. */
  numeroAutorizacao: string;
}

export interface CaptacaoAgua {
  tipo: TipoCaptacao | null;
  tipoOutroDescricao: string;
  /** schema v3: a captação possui outorga de direito de uso? (null = não informado) */
  possuiOutorga: boolean | null;
  /** schema v3: código/número da outorga no sistema SP Águas. */
  codigoSpAguas: string;
  /** schema v5: verificação item a item da proteção sanitária da captação. */
  protecao: Record<ItemProtecaoSanitaria, RespostaVerificacao | null>;
  /** schema v5: distâncias (m) da captação a fontes de contaminação; null = não informado / não há. */
  distancias: DistanciasCaptacao;
  /** schema v5 */
  reservatorio: Reservatorio;
  condicoesTecnicas: string;
  fotos: Foto[];
}

export type RespostaVerificacao = 'sim' | 'nao' | 'na';
export type ItemProtecaoSanitaria =
  | 'laje'
  | 'tampa'
  | 'cercamento'
  | 'vedacaoAnular'
  | 'montante'
  | 'drenagem';

export interface DistanciasCaptacao {
  fossaM: number | null;
  sumidouroM: number | null;
  criacaoAnimalM: number | null;
  agrotoxicoCombustivelM: number | null;
  outraFonte: string;
  outraFonteM: number | null;
}

export interface Reservatorio {
  possui: boolean | null;
  material: string;
  tampado: boolean | null;
  /** Texto livre: "há 6 meses", "03/2025", "nunca"… */
  ultimaLimpeza: string;
}

export type TipoTratamentoAgua = 'cloracao' | 'filtro' | 'fervura' | 'outro';
export type ResultadoColiformes = 'ausencia' | 'presenca';

/** schema v5: água destinada ao consumo humano. */
export interface AguaConsumoHumano {
  /** Recebe tratamento/desinfecção antes do consumo? */
  tratada: boolean | null;
  tratamentos: TipoTratamentoAgua[];
  tratamentoOutro: string;
  analiseRealizada: boolean | null;
  analiseData: DataLocal;
  analiseLaboratorio: string;
  coliformes: ResultadoColiformes | null;
  analiseObservacao: string;
}

export interface Fluxograma {
  pngDataUrl: string | null;
  strokesJson: string | null;
}

export interface UtilizacaoFluxograma {
  usos: UsoAgua[];
  usoOutroDescricao: string;
  /** schema v5 (preenchido quando há uso para consumo humano) */
  consumoHumano: AguaConsumoHumano;
  fluxograma: Fluxograma;
}

export type DestinoAguasCinzas = 'mesmo-sistema' | 'sistema-proprio' | 'ceu-aberto' | 'outro';
export type SinalMauFuncionamento = 'extravasamento' | 'odor' | 'afloramento' | 'vetores' | 'outro';
export type SimNaoVerificado = 'sim' | 'nao' | 'nao-verificado';
export type SituacaoLimpeza = 'sim' | 'nunca' | 'nao-sabe';
export type DestinoLodo = 'limpa-fossa' | 'outro' | 'nao-sabe';

export interface LancamentoEfluentes {
  tipo: TipoEfluente | null;
  tipoOutroDescricao: string;
  /** schema v5: destino das águas cinzas (pia, tanque, chuveiro). */
  aguasCinzas: DestinoAguasCinzas | null;
  aguasCinzasDescricao: string;
  /** schema v5: há sinais de mau funcionamento? */
  sinaisMauFuncionamento: boolean | null;
  sinais: SinalMauFuncionamento[];
  sinaisOutro: string;
  /** schema v5: solo encharcado / lençol freático raso no local de infiltração. */
  soloEncharcado: SimNaoVerificado | null;
  /** schema v5: limpeza (esgotamento) da fossa / biodigestor. */
  limpeza: SituacaoLimpeza | null;
  limpezaData: string;
  destinoLodo: DestinoLodo | null;
  destinoLodoOutro: string;
  condicoesOperacionais: string;
  distanciasRelevantes: string;
  fotos: Foto[];
}

export type SituacaoParecer = 'conforme' | 'conforme-ressalvas' | 'nao-conforme';

/** Parecer técnico do fiscal (preenchido na revisão). Adicionado no schema 2. */
export interface Parecer {
  situacao: SituacaoParecer | null;
  conclusao: string;
  recomendacoes: string;
}

export interface Vistoria {
  id: string;
  schemaVersion: number;
  status: StatusVistoria;
  dataVistoria: DataLocal;
  etapaAtual: NumeroEtapa;
  criadoEm: ISODateString;
  atualizadoEm: ISODateString;
  concluidaEm: ISODateString | null;
  etapa1: Identificacao;
  etapa2: LocalizacaoAmbiental;
  etapa3: CaptacaoAgua;
  etapa4: UtilizacaoFluxograma;
  etapa5: LancamentoEfluentes;
  parecer: Parecer;
}
