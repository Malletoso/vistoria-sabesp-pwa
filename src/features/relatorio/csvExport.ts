import type { Contratada, ItemProtecaoSanitaria, ResponsavelTecnico, Vistoria } from '../../types';
import { listarContratadas, listarResponsaveisTecnicos } from '../../db';
import { baixarArquivo } from '../../lib/dom';
import {
  LABEL_AGUAS_CINZAS,
  LABEL_AREA_INTERESSE,
  LABEL_AUTORIZACAO,
  LABEL_BIOMA,
  LABEL_COLIFORMES,
  LABEL_DESTINO_LODO,
  LABEL_INTERVENCAO,
  LABEL_LIMPEZA,
  LABEL_PROTECAO,
  LABEL_RESPOSTA,
  LABEL_SIM_NAO_VERIFICADO,
  LABEL_SINAIS,
  LABEL_SITUACAO,
  LABEL_STATUS,
  LABEL_TIPO_CAPTACAO,
  LABEL_TIPO_EFLUENTE,
  LABEL_TRATAMENTO,
  LABEL_USO,
  TIPOS_COM_LIMPEZA,
  hojeISO,
} from '../../models/vistoria';
import { descreverRegistro } from '../../models/responsavelTecnico';

export interface Referencias {
  contratadas: Map<string, Contratada>;
  rts: Map<string, ResponsavelTecnico>;
}

/** Separador ';' + BOM UTF-8: abre corretamente no Excel em português. */
const SEP = ';';

/**
 * Escapa um valor para CSV. Números saem com vírgula decimal.
 * Textos iniciados por = + - @ recebem apóstrofo (evita execução de fórmulas no Excel).
 */
export function escaparCsv(valor: unknown): string {
  if (valor === null || valor === undefined) return '';
  let s: string;
  if (typeof valor === 'number') s = Number.isFinite(valor) ? String(valor).replace('.', ',') : '';
  else if (typeof valor === 'boolean') s = valor ? 'Sim' : 'Não';
  else {
    s = String(valor);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  }
  return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

type Coluna = [cabecalho: string, valor: (v: Vistoria, r: Referencias) => unknown];

const snake = (s: string): string => s.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
const temLimpeza = (v: Vistoria): boolean => !!v.etapa5.tipo && TIPOS_COM_LIMPEZA.includes(v.etapa5.tipo);

/** Só preenchidas quando há uso para consumo humano. */
function colunasConsumoHumano(): Coluna[] {
  const se = (f: (ch: Vistoria['etapa4']['consumoHumano']) => unknown) => (v: Vistoria) =>
    v.etapa4.usos.includes('consumo-humano') ? f(v.etapa4.consumoHumano) : '';
  return [
    ['agua_tratada', se((ch) => ch.tratada)],
    ['tratamentos', se((ch) => (ch.tratada ? ch.tratamentos.map((t) => LABEL_TRATAMENTO[t]).join(' | ') : ''))],
    ['tratamento_outro', se((ch) => (ch.tratada ? ch.tratamentoOutro : ''))],
    ['analise_agua', se((ch) => ch.analiseRealizada)],
    ['analise_data', se((ch) => (ch.analiseRealizada ? ch.analiseData : ''))],
    ['analise_laboratorio', se((ch) => (ch.analiseRealizada ? ch.analiseLaboratorio : ''))],
    ['coliformes_e_coli', se((ch) => (ch.analiseRealizada && ch.coliformes ? LABEL_COLIFORMES[ch.coliformes] : ''))],
    ['analise_observacao', se((ch) => (ch.analiseRealizada ? ch.analiseObservacao : ''))],
  ];
}

const COLUNAS: Coluna[] = [
  ['id', (v) => v.id],
  ['status', (v) => LABEL_STATUS[v.status]],
  ['data_vistoria', (v) => v.dataVistoria],
  ['fiscal_nome', (v) => v.etapa1.fiscal.nome],
  ['fiscal_matricula', (v) => v.etapa1.fiscal.matricula],
  ['fiscal_unidade', (v) => v.etapa1.fiscal.unidade],
  ['contratada', (v, r) => r.contratadas.get(v.etapa1.contratadaId ?? '')?.razaoSocial],
  ['contratada_cnpj', (v, r) => r.contratadas.get(v.etapa1.contratadaId ?? '')?.cnpj],
  ['contrato', (v, r) => r.contratadas.get(v.etapa1.contratadaId ?? '')?.numeroContrato],
  ['rt_nome', (v, r) => r.rts.get(v.etapa1.responsavelTecnicoId ?? '')?.nome],
  ['rt_registro', (v, r) => {
    const rt = r.rts.get(v.etapa1.responsavelTecnicoId ?? '');
    return rt ? descreverRegistro(rt) : '';
  }],
  ['proprietario_nome', (v) => v.etapa1.proprietario.nome],
  ['proprietario_cpf_cnpj', (v) => v.etapa1.proprietario.cpfCnpj],
  ['proprietario_telefone', (v) => v.etapa1.proprietario.telefone],
  ['endereco', (v) => v.etapa1.proprietario.endereco],
  ['municipio', (v) => v.etapa1.proprietario.municipio],
  ['moradores', (v) => v.etapa1.moradores],
  ['art_projeto', (v) => v.etapa1.artProjeto],
  ['art_execucao', (v) => v.etapa1.artExecucao],
  ['latitude', (v) => v.etapa2.coordenada.latitude],
  ['longitude', (v) => v.etapa2.coordenada.longitude],
  ['latitude_gms', (v) => v.etapa2.coordenada.latitudeGMS],
  ['longitude_gms', (v) => v.etapa2.coordenada.longitudeGMS],
  ['coordenada_origem', (v) => (v.etapa2.coordenada.latitude === null ? '' : v.etapa2.coordenada.origem)],
  ['coordenada_precisao_m', (v) => v.etapa2.coordenada.precisaoMetros],
  ['referencia_rural', (v) => v.etapa2.referenciaRural],
  ['bioma', (v) => (v.etapa2.bioma ? LABEL_BIOMA[v.etapa2.bioma] : '')],
  ['curso_hidrico_proximo', (v) => v.etapa2.cursoHidricoProximo],
  ['curso_hidrico_distancia_m', (v) => v.etapa2.cursoHidricoDistanciaM],
  ['curso_hidrico_nome', (v) => v.etapa2.cursoHidricoNome],
  ['areas_interesse_ambiental', (v) => v.etapa2.areasInteresseAmbiental.map((a) => LABEL_AREA_INTERESSE[a]).join(' | ')],
  ['intervencao_ambiental', (v) => v.etapa2.intervencao.ocorre],
  ['intervencao_tipos', (v) => (v.etapa2.intervencao.ocorre ? v.etapa2.intervencao.tipos.map((t) => LABEL_INTERVENCAO[t]).join(' | ') : '')],
  ['intervencao_tipo_outro', (v) => (v.etapa2.intervencao.ocorre ? v.etapa2.intervencao.tipoOutroDescricao : '')],
  ['autorizacao_cetesb', (v) => {
    const i = v.etapa2.intervencao;
    return i.ocorre && i.autorizacaoCetesb ? LABEL_AUTORIZACAO[i.autorizacaoCetesb] : '';
  }],
  ['autorizacao_cetesb_numero', (v) => {
    const i = v.etapa2.intervencao;
    return i.ocorre && i.autorizacaoCetesb && i.autorizacaoCetesb !== 'nao' ? i.numeroAutorizacao : '';
  }],
  ['observacoes_ambientais', (v) => v.etapa2.observacoes],
  ['captacao_tipo', (v) => (v.etapa3.tipo ? LABEL_TIPO_CAPTACAO[v.etapa3.tipo] : '')],
  ['captacao_tipo_outro', (v) => v.etapa3.tipoOutroDescricao],
  ['captacao_possui_outorga', (v) => (v.etapa3.possuiOutorga === null ? '' : v.etapa3.possuiOutorga ? 'Sim' : 'Não')],
  ['captacao_codigo_sp_aguas', (v) => (v.etapa3.possuiOutorga ? v.etapa3.codigoSpAguas : '')],
  ...(Object.keys(LABEL_PROTECAO) as ItemProtecaoSanitaria[]).map(
    (k): Coluna => [`protecao_${snake(k)}`, (v) => (v.etapa3.protecao[k] ? LABEL_RESPOSTA[v.etapa3.protecao[k]!] : '')],
  ),
  ['dist_fossa_m', (v) => v.etapa3.distancias.fossaM],
  ['dist_sumidouro_m', (v) => v.etapa3.distancias.sumidouroM],
  ['dist_criacao_animal_m', (v) => v.etapa3.distancias.criacaoAnimalM],
  ['dist_agrotoxico_combustivel_m', (v) => v.etapa3.distancias.agrotoxicoCombustivelM],
  ['dist_outra_fonte', (v) => v.etapa3.distancias.outraFonte],
  ['dist_outra_fonte_m', (v) => v.etapa3.distancias.outraFonteM],
  ['reservatorio', (v) => v.etapa3.reservatorio.possui],
  ['reservatorio_material', (v) => (v.etapa3.reservatorio.possui ? v.etapa3.reservatorio.material : '')],
  ['reservatorio_tampado', (v) => (v.etapa3.reservatorio.possui ? v.etapa3.reservatorio.tampado : '')],
  ['reservatorio_ultima_limpeza', (v) => (v.etapa3.reservatorio.possui ? v.etapa3.reservatorio.ultimaLimpeza : '')],
  ['captacao_condicoes_tecnicas', (v) => v.etapa3.condicoesTecnicas],
  ['captacao_qtd_fotos', (v) => v.etapa3.fotos.length],
  ['usos_agua', (v) => v.etapa4.usos.map((u) => LABEL_USO[u]).join(' | ')],
  ['uso_outro', (v) => v.etapa4.usoOutroDescricao],
  ...colunasConsumoHumano(),
  ['fluxograma_desenhado', (v) => !!v.etapa4.fluxograma.pngDataUrl],
  ['efluente_tipo', (v) => (v.etapa5.tipo ? LABEL_TIPO_EFLUENTE[v.etapa5.tipo] : '')],
  ['efluente_tipo_outro', (v) => v.etapa5.tipoOutroDescricao],
  ['aguas_cinzas', (v) => (v.etapa5.aguasCinzas ? LABEL_AGUAS_CINZAS[v.etapa5.aguasCinzas] : '')],
  ['aguas_cinzas_descricao', (v) => v.etapa5.aguasCinzasDescricao],
  ['sinais_mau_funcionamento', (v) => v.etapa5.sinaisMauFuncionamento],
  ['sinais', (v) => (v.etapa5.sinaisMauFuncionamento ? v.etapa5.sinais.map((s) => LABEL_SINAIS[s]).join(' | ') : '')],
  ['sinais_outro', (v) => (v.etapa5.sinaisMauFuncionamento ? v.etapa5.sinaisOutro : '')],
  ['solo_encharcado', (v) => (v.etapa5.soloEncharcado ? LABEL_SIM_NAO_VERIFICADO[v.etapa5.soloEncharcado] : '')],
  ['limpeza_tanque', (v) => (temLimpeza(v) && v.etapa5.limpeza ? LABEL_LIMPEZA[v.etapa5.limpeza] : '')],
  ['limpeza_data', (v) => (temLimpeza(v) && v.etapa5.limpeza === 'sim' ? v.etapa5.limpezaData : '')],
  ['destino_lodo', (v) => {
    const e5 = v.etapa5;
    if (!temLimpeza(v) || e5.limpeza !== 'sim' || !e5.destinoLodo) return '';
    return e5.destinoLodo === 'outro' && e5.destinoLodoOutro.trim() ? e5.destinoLodoOutro : LABEL_DESTINO_LODO[e5.destinoLodo];
  }],
  ['efluente_condicoes_operacionais', (v) => v.etapa5.condicoesOperacionais],
  ['distancias_relevantes', (v) => v.etapa5.distanciasRelevantes],
  ['efluente_qtd_fotos', (v) => v.etapa5.fotos.length],
  ['parecer_situacao', (v) => (v.parecer.situacao ? LABEL_SITUACAO[v.parecer.situacao] : '')],
  ['parecer_conclusao', (v) => v.parecer.conclusao],
  ['parecer_recomendacoes', (v) => v.parecer.recomendacoes],
  ['criado_em', (v) => v.criadoEm],
  ['atualizado_em', (v) => v.atualizadoEm],
  ['concluida_em', (v) => v.concluidaEm],
];

export function gerarCsv(vistorias: Vistoria[], refs: Referencias): string {
  const linhas = [
    COLUNAS.map(([c]) => c).join(SEP),
    ...vistorias.map((v) => COLUNAS.map(([, f]) => escaparCsv(f(v, refs))).join(SEP)),
  ];
  return `﻿${linhas.join('\r\n')}\r\n`;
}

export async function exportarCsv(vistorias: Vistoria[], prefixo = 'vistorias'): Promise<void> {
  const [contratadas, rts] = await Promise.all([listarContratadas(), listarResponsaveisTecnicos()]);
  const csv = gerarCsv(vistorias, {
    contratadas: new Map(contratadas.map((c) => [c.id, c])),
    rts: new Map(rts.map((r) => [r.id, r])),
  });
  baixarArquivo(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${prefixo}-${hojeISO()}.csv`);
}
