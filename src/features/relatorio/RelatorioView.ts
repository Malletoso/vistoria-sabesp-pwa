import './relatorio.css';
import type {
  ConfiguracaoRelatorio,
  Contratada,
  Foto,
  IntervencaoAmbiental,
  ResponsavelTecnico,
  Vistoria,
} from '../../types';
import type { Limpeza, Parametros } from '../../router';
import {
  obterConfigRelatorio,
  listarContratadas,
  listarResponsaveisTecnicos,
  obterFotoBlob,
  obterVistoria,
} from '../../db';
import { esc, qs, toast } from '../../lib/dom';
import { dataPorExtenso, formatarData, formatarDataHora, formatarNumero } from '../../lib/format';
import {
  LABEL_AREA_INTERESSE,
  LABEL_BIOMA,
  LABEL_INTERVENCAO,
  LABEL_SITUACAO,
  LABEL_TIPO_CAPTACAO,
  LABEL_TIPO_EFLUENTE,
  LABEL_USO,
  tituloVistoria,
} from '../../models/vistoria';
import { descreverRegistro } from '../../models/responsavelTecnico';
import { exportarCsv } from './csvExport';

export interface DadosRelatorio {
  v: Vistoria;
  contratada: Contratada | undefined;
  rt: ResponsavelTecnico | undefined;
  /** blobRef → URL da imagem (object URL ou data URL) */
  urlsFotos: Map<string, string>;
  /** Logotipo e textos do cabeçalho. */
  config: ConfiguracaoRelatorio;
}

// ---------------------------------------------------------------------------
// Peças de HTML
// ---------------------------------------------------------------------------

const VAZIO = '<span class="rel-vazio">—</span>';

/** Valor escapado ou travessão. */
const val = (x: unknown): string => {
  const s = x === null || x === undefined ? '' : String(x).trim();
  return s ? esc(s) : VAZIO;
};

/** Linha da tabela de campos: um par (ocupa a largura) ou dois pares lado a lado. Valores já em HTML. */
function linha(r1: string, v1: string, r2?: string, v2?: string): string {
  if (r2 === undefined) return `<tr><th>${esc(r1)}</th><td colspan="3">${v1}</td></tr>`;
  return `<tr><th>${esc(r1)}</th><td>${v1}</td><th>${esc(r2)}</th><td>${v2 ?? VAZIO}</td></tr>`;
}

const grupo = (titulo: string): string => `<tr class="rel-grupo"><td colspan="4">${esc(titulo)}</td></tr>`;

const tabelaCampos = (linhas: string): string =>
  `<table class="rel-campos"><colgroup><col class="c-rot"><col><col class="c-rot"><col></colgroup><tbody>${linhas}</tbody></table>`;

/** Lista de opções com caixas marcadas/desmarcadas (estilo ficha de fiscalização). */
function checklist<K extends string>(
  rotulos: Record<K, string>,
  marcados: readonly (K | null)[],
  outro?: { chave: K; texto: string },
): string {
  return `<ul class="rel-check">${(Object.keys(rotulos) as K[])
    .map((k) => {
      const m = marcados.includes(k);
      const extra = m && outro && k === outro.chave && outro.texto.trim() ? `: ${esc(outro.texto.trim())}` : '';
      return `<li class="${m ? 'marcado' : ''}"><span class="rel-caixa" aria-hidden="true">${m ? '✓' : ''}</span>${esc(rotulos[k])}${extra}</li>`;
    })
    .join('')}</ul>`;
}

const blocoTexto = (titulo: string, texto: string): string =>
  `<h3>${esc(titulo)}</h3><p class="rel-texto">${val(texto)}</p>`;

function referenciaFotos(inicio: number, qtd: number): string {
  if (qtd === 0) return '<p class="rel-ref">Sem registro fotográfico.</p>';
  const faixa = qtd === 1 ? `Foto ${inicio}` : `Fotos ${inicio} a ${inicio + qtd - 1}`;
  return `<p class="rel-ref">Registro fotográfico: ${faixa} (Anexo I).</p>`;
}

function gradeFotos(fotos: Foto[], urls: Map<string, string>, inicio: number): string {
  return `<div class="rel-fotos">${fotos
    .map((f, i) => {
      const url = urls.get(f.blobRef);
      return `<figure class="rel-foto">
        <div class="rel-foto-img">${url ? `<img src="${url}" alt="">` : '<span>Imagem indisponível</span>'}</div>
        <figcaption><strong>Foto ${inicio + i}</strong> — ${val(f.legenda)}
          <small>Registrada em ${esc(formatarDataHora(f.criadaEm))}</small></figcaption>
      </figure>`;
    })
    .join('')}</div>`;
}

// ---------------------------------------------------------------------------
// Documento
// ---------------------------------------------------------------------------

/** Intervenção em APP / curso hídrico / lançamento e a autorização CETESB. */
function blocoIntervencao(int: IntervencaoAmbiental): string {
  const titulo = '<h3>Intervenções e autorização ambiental</h3>';
  if (int.ocorre !== true) {
    const texto = int.ocorre === false ? 'Não há intervenção em APP, curso hídrico ou lançamento de efluentes em corpo hídrico.' : VAZIO;
    return `${titulo}${tabelaCampos(linha('Intervenção', texto))}`;
  }
  const num = int.numeroAutorizacao.trim();
  const autorizacao =
    int.autorizacaoCetesb === 'sim'
      ? `Possui${num ? ` — nº ${esc(num)}` : ''}`
      : int.autorizacaoCetesb === 'em-analise'
        ? `Protocolada / em análise${num ? ` — processo ${esc(num)}` : ''}`
        : int.autorizacaoCetesb === 'nao'
          ? 'Não possui'
          : VAZIO;
  return `${titulo}
    ${checklist(LABEL_INTERVENCAO, int.tipos, { chave: 'outro', texto: int.tipoOutroDescricao })}
    ${tabelaCampos(linha('Autorização CETESB', autorizacao))}
    ${int.autorizacaoCetesb === 'nao' ? '<p class="rel-alerta"><strong>Atenção:</strong> intervenção sem autorização da CETESB.</p>' : ''}`;
}

/** Cabeçalho repetido em todas as páginas: logotipo + instituição à esquerda, identificação à direita. */
function cabecalho(config: ConfiguracaoRelatorio, numero: string, data: string): string {
  const l1 = config.cabecalhoLinha1.trim();
  const l2 = config.cabecalhoLinha2.trim();
  const org =
    l1 || l2
      ? `<div class="rel-org">${l1 ? `<strong>${esc(l1)}</strong>` : ''}${l2 ? `<span>${esc(l2)}</span>` : ''}</div>`
      : '';
  return `
    <div class="rel-cabecalho">
      <div class="rel-marca">
        ${config.logoDataUrl ? `<img class="rel-logo" src="${config.logoDataUrl}" alt="Logotipo">` : ''}
        ${org}
      </div>
      <div class="rel-ident">
        <span>Relatório de Vistoria Técnica</span>
        <strong>Nº ${esc(numero)}</strong>
        <span>${esc(data)}</span>
      </div>
    </div>`;
}

export function montarHtmlRelatorio({ v, contratada, rt, urlsFotos, config }: DadosRelatorio): string {
  const { etapa1: e1, etapa2: e2, etapa3: e3, etapa4: e4, etapa5: e5, parecer } = v;
  const c = e2.coordenada;
  const numero = v.id.slice(0, 8).toUpperCase();
  const temCoord = c.latitude !== null && c.longitude !== null;
  const inicioEfluentes = e3.fotos.length + 1;
  const totalFotos = e3.fotos.length + e5.fotos.length;

  const coordenadas = temCoord
    ? `<strong>${esc(c.latitudeGMS)}</strong> &nbsp; <strong>${esc(c.longitudeGMS)}</strong><br>
       <small>${formatarNumero(c.latitude, 6)}; ${formatarNumero(c.longitude, 6)} · WGS 84 ·
       ${c.origem === 'gps' ? `GPS${c.precisaoMetros !== null ? ` (±${formatarNumero(c.precisaoMetros, 0)} m)` : ''}` : 'informada manualmente'}
       · <a href="https://www.google.com/maps/search/?api=1&amp;query=${c.latitude},${c.longitude}">abrir no mapa ↗</a></small>`
    : VAZIO;

  const curso =
    e2.cursoHidricoProximo === null
      ? VAZIO
      : e2.cursoHidricoProximo
        ? `Sim${e2.cursoHidricoNome ? ` — ${esc(e2.cursoHidricoNome)}` : ''}${
            e2.cursoHidricoDistanciaM !== null ? `, a aprox. ${formatarNumero(e2.cursoHidricoDistanciaM, 0)} m` : ''
          }`
        : 'Não identificado nas proximidades';

  const selo = parecer.situacao
    ? `<span class="rel-selo rel-selo-${parecer.situacao}">${esc(LABEL_SITUACAO[parecer.situacao])}</span>`
    : `<span class="rel-selo">Não emitido</span>`;

  const sintese = `
    <section class="rel-sintese" aria-label="Quadro-síntese">
      <div><span>Proprietário / município</span><strong>${val(e1.proprietario.nome)}</strong><br>${val(e1.proprietario.municipio)}</div>
      <div><span>Data da vistoria</span><strong>${val(formatarData(v.dataVistoria))}</strong></div>
      <div><span>Localização</span>${temCoord ? `${esc(c.latitudeGMS)}<br>${esc(c.longitudeGMS)}` : VAZIO}</div>
      <div><span>Captação de água</span>${e3.tipo ? esc(LABEL_TIPO_CAPTACAO[e3.tipo]) : VAZIO}</div>
      <div><span>Esgotamento sanitário</span>${e5.tipo ? esc(LABEL_TIPO_EFLUENTE[e5.tipo]) : VAZIO}</div>
      <div><span>Parecer</span>${selo}</div>
    </section>`;

  const anexo =
    totalFotos === 0
      ? ''
      : `<section class="rel-anexo">
          <h2>Anexo I — Registro fotográfico</h2>
          ${e3.fotos.length ? `<h3>Captação de água</h3>${gradeFotos(e3.fotos, urlsFotos, 1)}` : ''}
          ${e5.fotos.length ? `<h3>Lançamento de efluentes</h3>${gradeFotos(e5.fotos, urlsFotos, inicioEfluentes)}` : ''}
        </section>`;

  return `
  <article class="relatorio ${v.status === 'rascunho' ? 'rel-rascunho' : ''}">
    <table class="rel-pagina">
      <thead><tr><td>${cabecalho(config, numero, formatarData(v.dataVistoria))}</td></tr></thead>
      <tbody><tr><td>

    <header class="rel-titulo">
      <p class="rel-sobretitulo">Relatório de Vistoria Técnica</p>
      <h1>Sistema individual de abastecimento de água e esgotamento sanitário em área rural</h1>
    </header>

    ${sintese}

    <section class="rel-secao">
      <h2>1. Identificação</h2>
      ${tabelaCampos(`
        ${grupo('Fiscalização')}
        ${linha('Fiscal', val(e1.fiscal.nome), 'Matrícula', val(e1.fiscal.matricula))}
        ${linha('Cargo', val(e1.fiscal.cargo), 'Unidade', val(e1.fiscal.unidade))}
        ${grupo('Empresa contratada')}
        ${linha('Razão social', val(contratada?.razaoSocial), 'CNPJ', val(contratada?.cnpj))}
        ${linha('Contrato', val(contratada?.numeroContrato))}
        ${linha('Resp. técnico', val(rt?.nome), 'Registro', val(rt ? descreverRegistro(rt) : ''))}
        ${linha('ART de projeto', val(e1.artProjeto), 'ART de execução', val(e1.artExecucao))}
        ${grupo('Proprietário e imóvel')}
        ${linha('Proprietário', val(e1.proprietario.nome), 'CPF / CNPJ', val(e1.proprietario.cpfCnpj))}
        ${linha('Imóvel', val(e1.proprietario.endereco), 'Telefone', val(e1.proprietario.telefone))}
        ${linha('Município', val(e1.proprietario.municipio))}
      `)}
    </section>

    <section class="rel-secao">
      <h2>2. Localização e caracterização ambiental</h2>
      ${tabelaCampos(`
        ${linha('Coordenadas', coordenadas)}
        ${linha('Altitude', c.altitudeMetros !== null ? `${formatarNumero(c.altitudeMetros, 0)} m` : VAZIO, 'Bioma', val(e2.bioma ? LABEL_BIOMA[e2.bioma] : ''))}
        ${linha('Acesso', val(e2.referenciaRural))}
        ${linha('Curso hídrico', curso)}
      `)}
      <h3>Áreas de interesse ambiental</h3>
      ${checklist(LABEL_AREA_INTERESSE, e2.areasInteresseAmbiental)}
      ${blocoIntervencao(e2.intervencao)}
      ${e2.observacoes.trim() ? blocoTexto('Observações', e2.observacoes) : ''}
    </section>

    <section class="rel-secao">
      <h2>3. Captação de água</h2>
      <h3>Tipo de captação</h3>
      ${checklist(LABEL_TIPO_CAPTACAO, [e3.tipo], { chave: 'outro', texto: e3.tipoOutroDescricao })}
      ${tabelaCampos(
        e3.possuiOutorga === true
          ? linha('Outorga', 'Sim', 'Código SP Águas', val(e3.codigoSpAguas))
          : linha('Outorga', e3.possuiOutorga === false ? 'Não possui' : VAZIO),
      )}
      ${blocoTexto('Condições técnicas observadas', e3.condicoesTecnicas)}
      ${referenciaFotos(1, e3.fotos.length)}
    </section>

    <section class="rel-secao">
      <h2>4. Utilização da água e fluxograma</h2>
      <h3>Usos da água</h3>
      ${checklist(LABEL_USO, e4.usos, { chave: 'outro', texto: e4.usoOutroDescricao })}
      <h3>Fluxograma do sistema</h3>
      ${
        e4.fluxograma.pngDataUrl
          ? `<figure class="rel-figura"><img src="${e4.fluxograma.pngDataUrl}" alt="Fluxograma do sistema">
             <figcaption><strong>Figura 1</strong> — Fluxograma do sistema de água e esgoto (croqui sem escala).</figcaption></figure>`
          : `<p class="rel-texto">${VAZIO}</p>`
      }
    </section>

    <section class="rel-secao">
      <h2>5. Lançamento de efluentes</h2>
      <h3>Sistema de tratamento / destinação</h3>
      ${checklist(LABEL_TIPO_EFLUENTE, [e5.tipo], { chave: 'outro', texto: e5.tipoOutroDescricao })}
      ${e5.tipo === 'lancamento-irregular' ? '<p class="rel-alerta"><strong>Atenção:</strong> constatado lançamento irregular de efluentes.</p>' : ''}
      ${blocoTexto('Condições operacionais', e5.condicoesOperacionais)}
      ${blocoTexto('Distâncias relevantes', e5.distanciasRelevantes)}
      ${referenciaFotos(inicioEfluentes, e5.fotos.length)}
    </section>

    <section class="rel-secao rel-parecer">
      <h2>6. Parecer técnico</h2>
      ${checklist(LABEL_SITUACAO, [parecer.situacao])}
      ${blocoTexto('Conclusão', parecer.conclusao)}
      ${blocoTexto('Recomendações / providências', parecer.recomendacoes)}
    </section>

    <section class="rel-fechamento">
      <p class="rel-local-data">${esc(e1.proprietario.municipio.trim() || '______________________')}, ${
        esc(dataPorExtenso(v.dataVistoria)) || '____ de ______________ de ______'
      }.</p>
      <div class="rel-assinaturas">
        <div class="rel-assinatura">
          <div class="rel-linha-assinatura"></div>
          <strong>${val(e1.fiscal.nome)}</strong>
          <span>Fiscal${e1.fiscal.matricula ? ` — matrícula ${esc(e1.fiscal.matricula)}` : ''}</span>
        </div>
        <div class="rel-assinatura">
          <div class="rel-linha-assinatura"></div>
          <strong>${val(rt?.nome)}</strong>
          <span>Responsável técnico${rt && descreverRegistro(rt) ? ` — ${esc(descreverRegistro(rt))}` : ''}</span>
        </div>
      </div>
      <p class="rel-emissao">Documento gerado em ${esc(formatarDataHora(new Date().toISOString()))} ·
        vistoria ${numero} · ${v.status === 'concluida' ? `concluída em ${esc(formatarDataHora(v.concluidaEm))}` : 'RASCUNHO'}</p>
    </section>

    ${anexo}

      </td></tr></tbody>
    </table>
  </article>`;
}

// ---------------------------------------------------------------------------
// Tela
// ---------------------------------------------------------------------------

interface OpcoesTela {
  voltarHref: string;
  voltarRotulo: string;
  permitirCsv: boolean;
  aviso?: string;
}

export function montarTelaRelatorio(raiz: HTMLElement, dados: DadosRelatorio, opcoes: OpcoesTela): Limpeza {
  const { v } = dados;
  const tituloOriginal = document.title;
  // O título da aba vira o nome sugerido do arquivo ao "Salvar como PDF".
  document.title = `Relatório de vistoria - ${tituloVistoria(v)} - ${formatarData(v.dataVistoria).replace(/\//g, '-')}`;
  document.body.classList.add('modo-relatorio');

  const aviso =
    opcoes.aviso ??
    (v.status === 'rascunho' ? 'Vistoria em rascunho: o relatório sai com a marca “RASCUNHO”.' : '');

  raiz.innerHTML = `
    <div class="relatorio-barra no-print">
      <a class="btn" href="${opcoes.voltarHref}">← ${esc(opcoes.voltarRotulo)}</a>
      <div class="acoes-linha">
        ${opcoes.permitirCsv ? '<button type="button" class="btn" data-acao="csv">Exportar CSV</button>' : ''}
        <button type="button" class="btn btn-primario btn-grande" data-acao="imprimir">🖨️ Imprimir / Salvar PDF</button>
      </div>
      ${aviso ? `<p class="aviso aviso-alerta">${esc(aviso)}</p>` : ''}
    </div>
    <div class="relatorio-folha">${montarHtmlRelatorio(dados)}</div>`;

  qs(raiz, '[data-acao="imprimir"]').addEventListener('click', async () => {
    // Garante que todas as imagens estão decodificadas antes de abrir a impressão.
    const imgs = Array.from(raiz.querySelectorAll<HTMLImageElement>('.relatorio img'));
    await Promise.all(imgs.map((img) => img.decode().catch(() => undefined)));
    window.print();
  });
  raiz.querySelector('[data-acao="csv"]')?.addEventListener('click', () => {
    exportarCsv([v], 'vistoria').catch((e: Error) => toast(e.message, 'erro'));
  });

  return () => {
    dados.urlsFotos.forEach((u) => u.startsWith('blob:') && URL.revokeObjectURL(u));
    document.body.classList.remove('modo-relatorio');
    document.title = tituloOriginal;
  };
}

export async function renderRelatorio(raiz: HTMLElement, params: Parametros): Promise<Limpeza> {
  const [v, contratadas, rts, config] = await Promise.all([
    obterVistoria(params.id!),
    listarContratadas(),
    listarResponsaveisTecnicos(),
    obterConfigRelatorio(),
  ]);
  if (!v) {
    raiz.innerHTML = `<section class="pagina"><div class="aviso aviso-erro">Vistoria não encontrada.</div><a class="btn" href="#/">Voltar</a></section>`;
    return () => undefined;
  }

  const urlsFotos = new Map<string, string>();
  for (const f of [...v.etapa3.fotos, ...v.etapa5.fotos]) {
    const reg = await obterFotoBlob(f.blobRef);
    if (reg) urlsFotos.set(f.blobRef, URL.createObjectURL(reg.blob));
  }

  return montarTelaRelatorio(
    raiz,
    {
      v,
      contratada: contratadas.find((c) => c.id === v.etapa1.contratadaId),
      rt: rts.find((r) => r.id === v.etapa1.responsavelTecnicoId),
      urlsFotos,
      config,
    },
    { voltarHref: `#/vistoria/${v.id}/revisao`, voltarRotulo: 'Voltar à vistoria', permitirCsv: true },
  );
}
