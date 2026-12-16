import type { RenderEtapa } from './WizardController';
import { qs } from '../../lib/dom';
import { campoArea, campoTexto, grupoCheckbox, grupoRadio, vincularFormulario } from '../../lib/form';
import { LABEL_COLIFORMES, LABEL_TRATAMENTO, LABEL_USO } from '../../models/vistoria';
import { CanvasFluxograma } from '../fluxograma/CanvasFluxograma';

export const renderEtapa4: RenderEtapa = (ctx) => {
  const { raiz, vistoria: v } = ctx;

  raiz.innerHTML = `
    <h2 class="etapa-titulo" tabindex="-1"><span class="etapa-num">4</span> Utilização da água e fluxograma</h2>

    <fieldset class="card">
      <legend>Usos da água <span class="obrig">*</span></legend>
      ${grupoCheckbox('etapa4.usos', LABEL_USO)}
      <div data-se="etapa4.usos~outro">
        ${campoTexto('Descreva o outro uso', 'etapa4.usoOutroDescricao', { classe: 'campo-largo' })}
      </div>
    </fieldset>

    <fieldset class="card" data-se="etapa4.usos~consumo-humano">
      <legend>Água para consumo humano</legend>
      <p class="rotulo-grupo">A água recebe tratamento / desinfecção antes do consumo?</p>
      ${grupoRadio('etapa4.consumoHumano.tratada', { true: 'Sim', false: 'Não' }, { tipo: 'boolean' })}
      <div data-se="etapa4.consumoHumano.tratada=true" class="bloco-condicional">
        <p class="rotulo-grupo">Tipo de tratamento</p>
        ${grupoCheckbox('etapa4.consumoHumano.tratamentos', LABEL_TRATAMENTO)}
        <div data-se="etapa4.consumoHumano.tratamentos~outro">
          ${campoTexto('Descreva o tratamento', 'etapa4.consumoHumano.tratamentoOutro', { classe: 'campo-largo' })}
        </div>
      </div>

      <p class="rotulo-grupo">Há análise de qualidade da água?</p>
      ${grupoRadio('etapa4.consumoHumano.analiseRealizada', { true: 'Sim', false: 'Não' }, { tipo: 'boolean' })}
      <div data-se="etapa4.consumoHumano.analiseRealizada=true" class="bloco-condicional">
        <div class="grade-2">
          ${campoTexto('Data da coleta / laudo', 'etapa4.consumoHumano.analiseData', { tipo: 'date' })}
          ${campoTexto('Laboratório', 'etapa4.consumoHumano.analiseLaboratorio')}
        </div>
        <p class="rotulo-grupo">Coliformes totais / <i>E. coli</i></p>
        ${grupoRadio('etapa4.consumoHumano.coliformes', LABEL_COLIFORMES)}
        ${campoArea('Outros resultados / observações do laudo', 'etapa4.consumoHumano.analiseObservacao', 'Ex.: turbidez, cloro residual, nitrato…', 2)}
      </div>
    </fieldset>

    <fieldset class="card">
      <legend>Fluxograma do sistema</legend>
      <p class="dica">Desenhe o caminho da água: captação → reservação/tratamento → pontos de uso → destinação dos efluentes.
      No tablet, use o dedo ou a caneta; no PC, o mouse.</p>
      <div id="fluxograma"></div>
    </fieldset>`;

  vincularFormulario(raiz, v, () => ctx.alterou());

  const canvas = new CanvasFluxograma(qs(raiz, '#fluxograma'), v.etapa4.fluxograma, (f) => {
    v.etapa4.fluxograma = f;
    ctx.alterou();
  });
  return () => canvas.destruir();
};
