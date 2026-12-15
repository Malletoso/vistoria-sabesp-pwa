import type { RenderEtapa } from './WizardController';
import { qs } from '../../lib/dom';
import { campoTexto, grupoCheckbox, vincularFormulario } from '../../lib/form';
import { LABEL_USO } from '../../models/vistoria';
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
