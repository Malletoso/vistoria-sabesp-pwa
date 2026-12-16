import type { RenderEtapa } from './WizardController';
import { qs } from '../../lib/dom';
import { campoArea, campoTexto, grupoCheckbox, grupoRadio, vincularFormulario } from '../../lib/form';
import {
  LABEL_AGUAS_CINZAS,
  LABEL_DESTINO_LODO,
  LABEL_LIMPEZA,
  LABEL_SIM_NAO_VERIFICADO,
  LABEL_SINAIS,
  LABEL_TIPO_EFLUENTE,
} from '../../models/vistoria';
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
      <legend>Águas cinzas (pia, tanque, chuveiro)</legend>
      ${grupoRadio('etapa5.aguasCinzas', LABEL_AGUAS_CINZAS)}
      <div data-se="etapa5.aguasCinzas=sistema-proprio|outro">
        ${campoTexto('Descreva o destino', 'etapa5.aguasCinzasDescricao', { classe: 'campo-largo' })}
      </div>
      <p class="aviso aviso-erro" data-se="etapa5.aguasCinzas=ceu-aberto">
        Águas cinzas a céu aberto: registre o local de lançamento e fotos.
      </p>
    </fieldset>

    <fieldset class="card">
      <legend>Funcionamento</legend>
      <p class="rotulo-grupo">Há sinais de mau funcionamento?</p>
      ${grupoRadio('etapa5.sinaisMauFuncionamento', { true: 'Sim', false: 'Não' }, { tipo: 'boolean' })}
      <div data-se="etapa5.sinaisMauFuncionamento=true" class="bloco-condicional">
        ${grupoCheckbox('etapa5.sinais', LABEL_SINAIS)}
        <div data-se="etapa5.sinais~outro">
          ${campoTexto('Descreva', 'etapa5.sinaisOutro', { classe: 'campo-largo' })}
        </div>
      </div>
      <p class="rotulo-grupo">Solo encharcado / lençol freático raso no local de infiltração?</p>
      ${grupoRadio('etapa5.soloEncharcado', LABEL_SIM_NAO_VERIFICADO)}
    </fieldset>

    <fieldset class="card" data-se="etapa5.tipo=fossa-filtro-sumidouro|biodigestor">
      <legend>Limpeza (esgotamento) do tanque</legend>
      ${grupoRadio('etapa5.limpeza', LABEL_LIMPEZA)}
      <div data-se="etapa5.limpeza=sim" class="bloco-condicional">
        <div class="grade-2">
          ${campoTexto('Data aproximada da última limpeza', 'etapa5.limpezaData', { placeholder: 'Ex.: 03/2024 ou há 2 anos' })}
        </div>
        <p class="rotulo-grupo">Destino do lodo</p>
        ${grupoRadio('etapa5.destinoLodo', LABEL_DESTINO_LODO)}
        <div data-se="etapa5.destinoLodo=outro">
          ${campoTexto('Descreva o destino do lodo', 'etapa5.destinoLodoOutro', { classe: 'campo-largo' })}
        </div>
      </div>
    </fieldset>

    <fieldset class="card">
      <legend>Condições operacionais</legend>
      ${campoArea(
        'Condições operacionais observadas',
        'etapa5.condicoesOperacionais',
        'Ex.: estado de conservação, tampas, dimensões, outras observações…',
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
