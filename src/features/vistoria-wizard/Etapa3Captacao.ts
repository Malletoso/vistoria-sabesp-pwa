import type { RenderEtapa } from './WizardController';
import { qs } from '../../lib/dom';
import { campoArea, campoTexto, grupoRadio, linhaVerificacao, vincularFormulario } from '../../lib/form';
import { LABEL_DISTANCIA, LABEL_PROTECAO, LABEL_TIPO_CAPTACAO } from '../../models/vistoria';
import { montarGaleria } from './FotoGaleria';

const numero = 'data-type="number" inputmode="decimal"';

export const renderEtapa3: RenderEtapa = (ctx) => {
  const { raiz, vistoria: v } = ctx;

  raiz.innerHTML = `
    <h2 class="etapa-titulo" tabindex="-1"><span class="etapa-num">3</span> Captação de água</h2>

    <fieldset class="card">
      <legend>Tipo de captação <span class="obrig">*</span></legend>
      ${grupoRadio('etapa3.tipo', LABEL_TIPO_CAPTACAO)}
      <div data-se="etapa3.tipo=outro">
        ${campoTexto('Descreva o tipo de captação', 'etapa3.tipoOutroDescricao', { classe: 'campo-largo' })}
      </div>
    </fieldset>

    <fieldset class="card">
      <legend>Outorga de direito de uso</legend>
      <p class="dica">A captação possui outorga?</p>
      ${grupoRadio('etapa3.possuiOutorga', { true: 'Sim', false: 'Não' }, { tipo: 'boolean' })}
      <div class="grade-2" data-se="etapa3.possuiOutorga=true">
        ${campoTexto('Código SP Águas', 'etapa3.codigoSpAguas', { placeholder: 'Nº / código da outorga no SP Águas', attrs: 'autocomplete="off"' })}
      </div>
    </fieldset>

    <fieldset class="card">
      <legend>Proteção sanitária da captação</legend>
      <p class="dica">Marque <strong>N/A</strong> quando o item não se aplica ao tipo de captação (ex.: vedação do espaço anular em nascente).</p>
      <div class="verif-lista">
        ${Object.entries(LABEL_PROTECAO)
          .map(([item, rotulo]) => linhaVerificacao(`etapa3.protecao.${item}`, rotulo))
          .join('')}
      </div>
    </fieldset>

    <fieldset class="card">
      <legend>Distância da captação a fontes de contaminação</legend>
      <p class="dica">Em metros. Deixe em branco quando a fonte não existir no imóvel.</p>
      <div class="grade-2">
        ${Object.entries(LABEL_DISTANCIA)
          .map(([campo, rotulo]) => campoTexto(`${rotulo} (m)`, `etapa3.distancias.${campo}`, { attrs: numero }))
          .join('')}
        ${campoTexto('Outra fonte', 'etapa3.distancias.outraFonte', { placeholder: 'Ex.: cemitério, lixão, galinheiro' })}
        ${campoTexto('Distância da outra fonte (m)', 'etapa3.distancias.outraFonteM', { attrs: numero })}
      </div>
    </fieldset>

    <fieldset class="card">
      <legend>Reservatório</legend>
      <p class="dica">Há reservatório (caixa d'água) entre a captação e o consumo?</p>
      ${grupoRadio('etapa3.reservatorio.possui', { true: 'Sim', false: 'Não' }, { tipo: 'boolean' })}
      <div data-se="etapa3.reservatorio.possui=true" class="bloco-condicional">
        <div class="grade-2">
          ${campoTexto('Material / capacidade', 'etapa3.reservatorio.material', { placeholder: 'Ex.: polietileno 1.000 L' })}
          ${campoTexto('Última limpeza', 'etapa3.reservatorio.ultimaLimpeza', { placeholder: 'Ex.: há 6 meses, 03/2025, nunca' })}
        </div>
        <p class="rotulo-grupo">Reservatório tampado?</p>
        ${grupoRadio('etapa3.reservatorio.tampado', { true: 'Sim', false: 'Não' }, { tipo: 'boolean' })}
      </div>
    </fieldset>

    <fieldset class="card">
      <legend>Condições técnicas</legend>
      ${campoArea(
        'Condições técnicas observadas',
        'etapa3.condicoesTecnicas',
        'Ex.: profundidade, revestimento, bomba, estado de conservação, outras observações…',
        5,
      )}
    </fieldset>

    <fieldset class="card">
      <legend>Fotos da captação</legend>
      <div id="galeria-captacao"></div>
    </fieldset>`;

  vincularFormulario(raiz, v, () => ctx.alterou());
  return montarGaleria(qs(raiz, '#galeria-captacao'), v.etapa3.fotos, (imediato) => ctx.alterou(imediato));
};
