import type { RenderEtapa } from './WizardController';
import { esc, qs, toast } from '../../lib/dom';
import { campoArea, campoTexto, grupoCheckbox, grupoRadio, opcoesSelect, vincularFormulario } from '../../lib/form';
import { avisosCoordenada, decimalParaGMS, interpretarCoordenada, lerGPS, type Eixo } from '../../lib/geo';
import { formatarDataHora, formatarNumero } from '../../lib/format';
import { LABEL_AREA_INTERESSE, LABEL_AUTORIZACAO, LABEL_BIOMA, LABEL_INTERVENCAO } from '../../models/vistoria';

export const renderEtapa2: RenderEtapa = (ctx) => {
  const { raiz, vistoria: v } = ctx;
  const e2 = v.etapa2;
  const c = e2.coordenada;

  raiz.innerHTML = `
    <h2 class="etapa-titulo" tabindex="-1"><span class="etapa-num">2</span> Localização e caracterização ambiental</h2>

    <fieldset class="card">
      <legend>Coordenadas geográficas <span class="obrig">*</span></legend>
      <div class="gps-acoes">
        <button type="button" class="btn btn-primario btn-grande" data-acao="gps">📍 Capturar GPS</button>
        <span class="gps-status" role="status"></span>
      </div>
      <div class="grade-2">
        <label class="campo"><span>Latitude</span>
          <input type="text" id="lat" inputmode="text" autocomplete="off" placeholder="-23,550520 ou 23°33'01,87&quot; S">
          <small class="gms" data-gms="lat"></small>
        </label>
        <label class="campo"><span>Longitude</span>
          <input type="text" id="lon" inputmode="text" autocomplete="off" placeholder="-46,633308 ou 46°37'59,91&quot; W">
          <small class="gms" data-gms="lon"></small>
        </label>
      </div>
      <p class="meta coord-info"></p>
      <div class="avisos-coord"></div>
      <p class="dica">Aceita graus decimais (negativo = Sul/Oeste) ou GMS. Datum WGS 84 (GPS).</p>
    </fieldset>

    <fieldset class="card">
      <legend>Acesso e bioma</legend>
      <div class="grade-2">
        ${campoArea('Referência de acesso (zona rural)', 'etapa2.referenciaRural', 'Ex.: Estrada Municipal SPA-123, km 4; após a ponte, 2ª porteira à direita.', 3)}
        <label class="campo"><span>Bioma</span><select data-bind="etapa2.bioma">${opcoesSelect(LABEL_BIOMA)}</select></label>
      </div>
    </fieldset>

    <fieldset class="card">
      <legend>Curso hídrico próximo</legend>
      ${grupoRadio('etapa2.cursoHidricoProximo', { true: 'Sim', false: 'Não' }, { tipo: 'boolean' })}
      <div class="grade-2" data-se="etapa2.cursoHidricoProximo=true">
        ${campoTexto('Distância aproximada (m)', 'etapa2.cursoHidricoDistanciaM', { attrs: 'data-type="number" inputmode="decimal"' })}
        ${campoTexto('Nome do curso hídrico', 'etapa2.cursoHidricoNome', { placeholder: 'Ex.: Córrego do Moinho' })}
      </div>
    </fieldset>

    <fieldset class="card">
      <legend>Áreas de interesse ambiental</legend>
      ${grupoCheckbox('etapa2.areasInteresseAmbiental', LABEL_AREA_INTERESSE)}
    </fieldset>

    <fieldset class="card">
      <legend>Intervenções e autorização CETESB</legend>
      <p class="dica">O sistema envolve intervenção em APP, em curso hídrico ou lançamento de efluentes em corpo hídrico?</p>
      ${grupoRadio('etapa2.intervencao.ocorre', { true: 'Sim', false: 'Não' }, { tipo: 'boolean' })}
      <div data-se="etapa2.intervencao.ocorre=true" class="bloco-condicional">
        <p class="rotulo-grupo">Tipo de intervenção</p>
        ${grupoCheckbox('etapa2.intervencao.tipos', LABEL_INTERVENCAO)}
        <div data-se="etapa2.intervencao.tipos~outro">
          ${campoTexto('Descreva a intervenção', 'etapa2.intervencao.tipoOutroDescricao', { classe: 'campo-largo' })}
        </div>
        <p class="rotulo-grupo">Possui autorização da CETESB?</p>
        ${grupoRadio('etapa2.intervencao.autorizacaoCetesb', LABEL_AUTORIZACAO)}
        <div class="grade-2" data-se="etapa2.intervencao.autorizacaoCetesb=sim|em-analise">
          ${campoTexto('Nº da autorização / processo CETESB', 'etapa2.intervencao.numeroAutorizacao', { attrs: 'autocomplete="off"' })}
        </div>
      </div>
    </fieldset>

    <fieldset class="card">
      <legend>Observações</legend>
      ${campoArea('Observações ambientais', 'etapa2.observacoes', '', 4)}
    </fieldset>`;

  vincularFormulario(raiz, v, () => ctx.alterou());

  const inputs: Record<Eixo, HTMLInputElement> = {
    lat: qs<HTMLInputElement>(raiz, '#lat'),
    lon: qs<HTMLInputElement>(raiz, '#lon'),
  };
  const gpsStatus = qs(raiz, '.gps-status');

  const renderCoord = () => {
    inputs.lat.value = c.latitude === null ? '' : formatarNumero(c.latitude, 6).replace(/\./g, '');
    inputs.lon.value = c.longitude === null ? '' : formatarNumero(c.longitude, 6).replace(/\./g, '');
    qs(raiz, '[data-gms="lat"]').textContent = c.latitudeGMS;
    qs(raiz, '[data-gms="lon"]').textContent = c.longitudeGMS;
    const partes: string[] = [];
    if (c.latitude !== null && c.longitude !== null) {
      partes.push(`Origem: ${c.origem === 'gps' ? 'GPS do dispositivo' : 'digitação manual'}`);
      if (c.origem === 'gps' && c.precisaoMetros !== null) partes.push(`precisão ±${formatarNumero(c.precisaoMetros, 0)} m`);
      if (c.altitudeMetros !== null) partes.push(`altitude ${formatarNumero(c.altitudeMetros, 0)} m`);
      if (c.capturadaEm) partes.push(`em ${formatarDataHora(c.capturadaEm)}`);
    }
    qs(raiz, '.coord-info').textContent = partes.join(' · ');
    qs(raiz, '.avisos-coord').innerHTML = avisosCoordenada(c.latitude, c.longitude)
      .map((a) => `<p class="aviso aviso-alerta">${esc(a)}</p>`)
      .join('');
  };

  const atualizarGMS = () => {
    c.latitudeGMS = c.latitude === null ? '' : decimalParaGMS(c.latitude, 'lat');
    c.longitudeGMS = c.longitude === null ? '' : decimalParaGMS(c.longitude, 'lon');
  };

  for (const eixo of ['lat', 'lon'] as const) {
    inputs[eixo].addEventListener('change', () => {
      const texto = inputs[eixo].value;
      const valor = interpretarCoordenada(texto, eixo);
      if (texto.trim() && valor === null) {
        toast(`${eixo === 'lat' ? 'Latitude' : 'Longitude'} inválida.`, 'erro');
        inputs[eixo].setAttribute('aria-invalid', 'true');
        return;
      }
      inputs[eixo].removeAttribute('aria-invalid');
      if (eixo === 'lat') c.latitude = valor;
      else c.longitude = valor;
      c.origem = 'manual';
      c.precisaoMetros = null;
      c.altitudeMetros = null;
      c.capturadaEm = new Date().toISOString();
      atualizarGMS();
      renderCoord();
      ctx.alterou();
    });
  }

  qs(raiz, '[data-acao="gps"]').addEventListener('click', async (e) => {
    const botao = e.currentTarget as HTMLButtonElement;
    botao.disabled = true;
    gpsStatus.textContent = 'Obtendo posição… (em área aberta a precisão melhora)';
    try {
      const g = await lerGPS();
      c.latitude = g.latitude;
      c.longitude = g.longitude;
      c.precisaoMetros = g.precisaoMetros;
      c.altitudeMetros = g.altitudeMetros;
      c.origem = 'gps';
      c.capturadaEm = new Date().toISOString();
      atualizarGMS();
      renderCoord();
      ctx.alterou(true);
      gpsStatus.textContent =
        g.precisaoMetros > 30
          ? `Capturado, mas com baixa precisão (±${formatarNumero(g.precisaoMetros, 0)} m). Tente novamente se possível.`
          : 'Posição capturada.';
    } catch (erro) {
      gpsStatus.textContent = '';
      toast((erro as Error).message, 'erro', 7000);
    } finally {
      botao.disabled = false;
    }
  });

  renderCoord();
};
