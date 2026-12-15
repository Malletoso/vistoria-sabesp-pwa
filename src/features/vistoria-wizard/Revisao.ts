import type { RenderEtapa } from './WizardController';
import { esc, qs, toast } from '../../lib/dom';
import { campoArea, grupoRadio, vincularFormulario } from '../../lib/form';
import { formatarData, formatarDataHora } from '../../lib/format';
import {
  ETAPAS,
  LABEL_SITUACAO,
  LABEL_TIPO_CAPTACAO,
  LABEL_TIPO_EFLUENTE,
  LABEL_USO,
  validarVistoria,
  type Pendencia,
} from '../../models/vistoria';
import { exportarCsv } from '../relatorio/csvExport';
import { navegar } from '../../router';

export const renderRevisao: RenderEtapa = (ctx) => {
  const { raiz, vistoria: v, contratadas, rts } = ctx;
  const contratada = contratadas.find((c) => c.id === v.etapa1.contratadaId);
  const rt = rts.find((r) => r.id === v.etapa1.responsavelTecnicoId);

  // Partes estáticas (resumo e formulário do parecer) são montadas uma vez;
  // banner, pendências e ações são redesenhados a cada alteração (sem perder o foco dos campos).
  raiz.innerHTML = `
    <h2 class="etapa-titulo" tabindex="-1">Revisão e parecer</h2>
    <div data-banner></div>

    <section class="card">
      <h3>Resumo</h3>
      <dl class="resumo">
        <dt>Proprietário</dt><dd>${esc(v.etapa1.proprietario.nome) || '—'}</dd>
        <dt>Município</dt><dd>${esc(v.etapa1.proprietario.municipio) || '—'}</dd>
        <dt>Data</dt><dd>${esc(formatarData(v.dataVistoria)) || '—'}</dd>
        <dt>Contratada</dt><dd>${esc(contratada?.razaoSocial) || '—'}</dd>
        <dt>Resp. técnico</dt><dd>${esc(rt?.nome) || '—'}</dd>
        <dt>Coordenadas</dt><dd>${v.etapa2.coordenada.latitudeGMS ? `${esc(v.etapa2.coordenada.latitudeGMS)} · ${esc(v.etapa2.coordenada.longitudeGMS)}` : '—'}</dd>
        <dt>Captação</dt><dd>${v.etapa3.tipo ? esc(LABEL_TIPO_CAPTACAO[v.etapa3.tipo]) : '—'} (${v.etapa3.fotos.length} foto(s))</dd>
        <dt>Usos</dt><dd>${v.etapa4.usos.map((u) => esc(LABEL_USO[u])).join(', ') || '—'}</dd>
        <dt>Efluentes</dt><dd>${v.etapa5.tipo ? esc(LABEL_TIPO_EFLUENTE[v.etapa5.tipo]) : '—'} (${v.etapa5.fotos.length} foto(s))</dd>
      </dl>
    </section>

    <fieldset class="card" id="parecer">
      <legend>Parecer técnico <span class="obrig">*</span></legend>
      ${grupoRadio('parecer.situacao', LABEL_SITUACAO)}
      ${campoArea('Conclusão', 'parecer.conclusao', 'Síntese da situação encontrada: o sistema atende / não atende aos requisitos, principais constatações…', 4)}
      ${campoArea('Recomendações / providências', 'parecer.recomendacoes', 'Ex.: instalar tampa de concreto no poço; afastar o sumidouro para no mínimo 30 m do poço…', 4)}
    </fieldset>

    <section class="card">
      <h3>Pendências</h3>
      <div data-pendencias></div>
    </section>

    <div class="acoes-linha acoes-revisao" data-acoes></div>`;

  const banner = qs(raiz, '[data-banner]');
  const pendencias = qs(raiz, '[data-pendencias]');
  const acoes = qs(raiz, '[data-acoes]');

  const grupo = (titulo: string, ir: string, itens: Pendencia[]) =>
    itens.length === 0
      ? ''
      : `<li><button type="button" class="link" data-ir="${ir}">${esc(titulo)}</button>
         <ul>${itens.map((p) => `<li class="pend-${p.nivel}">${p.nivel === 'erro' ? '⛔' : '⚠️'} ${esc(p.mensagem)}</li>`).join('')}</ul></li>`;

  const atualizar = () => {
    const pend = validarVistoria(v);
    const erros = pend.filter((p) => p.nivel === 'erro');
    const concluida = v.status === 'concluida';

    banner.innerHTML = concluida
      ? `<div class="aviso aviso-sucesso">Vistoria concluída em ${esc(formatarDataHora(v.concluidaEm))}. Alterações continuam sendo salvas.</div>`
      : '';

    pendencias.innerHTML =
      pend.length === 0
        ? '<p class="aviso aviso-sucesso">Nenhuma pendência. Tudo pronto!</p>'
        : `<ul class="pendencias">${ETAPAS.map((e) =>
            grupo(`${e.numero}. ${e.titulo}`, String(e.numero), pend.filter((p) => p.etapa === e.numero)),
          ).join('')}${grupo('Parecer técnico', 'parecer', pend.filter((p) => p.etapa === 'parecer'))}</ul>
          ${erros.length ? '<p class="dica">Itens ⛔ impedem a conclusão. Itens ⚠️ são recomendações.</p>' : ''}`;

    acoes.innerHTML = `
      ${
        concluida
          ? `<button type="button" class="btn btn-grande" data-acao="reabrir">Reabrir como rascunho</button>`
          : `<button type="button" class="btn btn-primario btn-grande" data-acao="concluir" ${erros.length ? 'disabled' : ''}>✔ Concluir vistoria</button>`
      }
      <button type="button" class="btn btn-grande" data-acao="relatorio">📄 Gerar relatório</button>
      <button type="button" class="btn btn-grande" data-acao="csv">Exportar CSV</button>`;
  };

  vincularFormulario(raiz, v, () => {
    ctx.alterou();
    atualizar();
  });

  // O contêiner é reaproveitado entre etapas: o ouvinte precisa ser removido na limpeza.
  const aoClicar = async (e: MouseEvent) => {
    const alvo = e.target as HTMLElement;
    const ir = alvo.closest<HTMLElement>('[data-ir]');
    if (ir) {
      if (ir.dataset.ir === 'parecer') {
        qs(raiz, '#parecer').scrollIntoView({ behavior: 'smooth', block: 'start' });
        raiz.querySelector<HTMLInputElement>('#parecer input')?.focus({ preventScroll: true });
      } else {
        ctx.irPara(Number(ir.dataset.ir) as 1 | 2 | 3 | 4 | 5);
      }
      return;
    }
    switch (alvo.closest<HTMLElement>('[data-acao]')?.dataset.acao) {
      case 'concluir':
        v.status = 'concluida';
        v.concluidaEm = new Date().toISOString();
        ctx.alterou(true);
        toast('Vistoria concluída.', 'sucesso');
        atualizar();
        break;
      case 'reabrir':
        v.status = 'rascunho';
        v.concluidaEm = null;
        ctx.alterou(true);
        atualizar();
        break;
      case 'relatorio':
        navegar(`/relatorio/${v.id}`);
        break;
      case 'csv':
        await exportarCsv([v], 'vistoria');
        break;
    }
  };

  raiz.addEventListener('click', aoClicar);
  atualizar();
  return () => raiz.removeEventListener('click', aoClicar);
};
