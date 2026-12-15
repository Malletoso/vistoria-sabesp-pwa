import type { RenderEtapa } from './WizardController';
import { qs } from '../../lib/dom';
import { campoArea, campoTexto, grupoRadio, vincularFormulario } from '../../lib/form';
import { LABEL_TIPO_CAPTACAO } from '../../models/vistoria';
import { montarGaleria } from './FotoGaleria';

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
      <legend>Condições técnicas</legend>
      ${campoArea(
        'Condições técnicas observadas',
        'etapa3.condicoesTecnicas',
        'Ex.: profundidade, revestimento, laje de proteção, tampa, cercamento, bomba, reservatório, distância de fontes de contaminação…',
        6,
      )}
    </fieldset>

    <fieldset class="card">
      <legend>Fotos da captação</legend>
      <div id="galeria-captacao"></div>
    </fieldset>`;

  vincularFormulario(raiz, v, () => ctx.alterou());
  return montarGaleria(qs(raiz, '#galeria-captacao'), v.etapa3.fotos, (imediato) => ctx.alterou(imediato));
};
