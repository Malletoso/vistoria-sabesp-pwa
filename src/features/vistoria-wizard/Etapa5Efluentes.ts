import type { RenderEtapa } from './WizardController';
import { qs } from '../../lib/dom';
import { campoArea, campoTexto, grupoRadio, vincularFormulario } from '../../lib/form';
import { LABEL_TIPO_EFLUENTE } from '../../models/vistoria';
import { montarGaleria } from './FotoGaleria';

export const renderEtapa5: RenderEtapa = (ctx) => {
  const { raiz, vistoria: v } = ctx;

  raiz.innerHTML = `
    <h2 class="etapa-titulo" tabindex="-1"><span class="etapa-num">5</span> Lançamento de efluentes</h2>

    <fieldset class="card">
      <legend>Tipo de sistema / lançamento <span class="obrig">*</span></legend>
      ${grupoRadio('etapa5.tipo', LABEL_TIPO_EFLUENTE)}
      <div data-se="etapa5.tipo=outro">
        ${campoTexto('Descreva o tipo de lançamento', 'etapa5.tipoOutroDescricao', { classe: 'campo-largo' })}
      </div>
      <p class="aviso aviso-erro" data-se="etapa5.tipo=lancamento-irregular">
        Lançamento irregular identificado: descreva a situação (local, corpo receptor, evidências) nas condições operacionais e registre fotos.
      </p>
    </fieldset>

    <fieldset class="card">
      <legend>Condições operacionais</legend>
      ${campoArea(
        'Condições operacionais observadas',
        'etapa5.condicoesOperacionais',
        'Ex.: estado de conservação, tampas, extravasamento, odor, limpeza/esgotamento periódico, dimensões…',
        5,
      )}
      ${campoArea(
        'Distâncias relevantes',
        'etapa5.distanciasRelevantes',
        'Ex.: sumidouro a 32 m do poço; 18 m do córrego; 4 m da divisa…',
        3,
      )}
    </fieldset>

    <fieldset class="card">
      <legend>Fotos do sistema de efluentes</legend>
      <div id="galeria-efluentes"></div>
    </fieldset>`;

  vincularFormulario(raiz, v, () => ctx.alterou());
  return montarGaleria(qs(raiz, '#galeria-efluentes'), v.etapa5.fotos, (imediato) => ctx.alterou(imediato));
};
