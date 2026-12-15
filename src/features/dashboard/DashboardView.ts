import type { Contratada, StatusVistoria, Vistoria } from '../../types';
import type { Limpeza } from '../../router';
import { navegar } from '../../router';
import {
  excluirVistoria,
  listarContratadas,
  listarVistorias,
  obterPerfil,
  salvarVistoria,
} from '../../db';
import { esc, qs, toast } from '../../lib/dom';
import { formatarBytes, formatarData, formatarDataHora } from '../../lib/format';
import { infoArmazenamento, ultimoBackup } from '../../lib/backup';
import { perfilCompleto, snapshotFiscal } from '../../models/fiscal';
import {
  ETAPAS,
  LABEL_STATUS,
  etapaCompleta,
  novaVistoria,
  tituloVistoria,
  validarVistoria,
} from '../../models/vistoria';
import { exportarCsv } from '../relatorio/csvExport';

type Filtro = 'todas' | StatusVistoria;

export async function renderDashboard(raiz: HTMLElement): Promise<Limpeza> {
  const [vistorias, contratadas, perfil] = await Promise.all([
    listarVistorias(),
    listarContratadas(),
    obterPerfil(),
  ]);
  const mapaContratadas = new Map<string, Contratada>(contratadas.map((c) => [c.id, c]));
  let filtro: Filtro = 'todas';
  let busca = '';

  raiz.innerHTML = `
  <section class="pagina">
    <div class="pagina-cabecalho">
      <div>
        <h1>Vistorias</h1>
        <p class="sub">Registros salvos neste dispositivo</p>
      </div>
      <button class="btn btn-primario btn-grande" data-acao="nova">+ Nova vistoria</button>
    </div>

    ${
      perfilCompleto(perfil)
        ? ''
        : `<div class="aviso aviso-alerta">Antes de iniciar, preencha o seu <a href="#/perfil">Perfil do Fiscal</a> (nome e matrícula).</div>`
    }
    <div class="aviso" data-aviso-backup hidden></div>

    <div class="filtros">
      <div class="segmentado" role="group" aria-label="Filtrar por status">
        <button type="button" data-filtro="todas" aria-pressed="true">Todas</button>
        <button type="button" data-filtro="rascunho" aria-pressed="false">Rascunhos</button>
        <button type="button" data-filtro="concluida" aria-pressed="false">Concluídas</button>
      </div>
      <input type="search" class="busca" placeholder="Buscar proprietário, município, contratada…" aria-label="Buscar">
      <button class="btn" type="button" data-acao="csv" title="Exporta as vistorias da lista atual">Exportar CSV</button>
    </div>

    <ul class="lista-vistorias" aria-live="polite"></ul>
    <p class="rodape-info" data-armazenamento></p>
    <p class="rodape-info"><a href="#/modelo-relatorio">Ver modelo de relatório (dados fictícios)</a></p>
  </section>`;

  const lista = qs(raiz, '.lista-vistorias');

  const filtradas = (): Vistoria[] => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR');
    return vistorias.filter((v) => {
      if (filtro !== 'todas' && v.status !== filtro) return false;
      if (!termo) return true;
      const alvo = [
        v.etapa1.proprietario.nome,
        v.etapa1.proprietario.municipio,
        mapaContratadas.get(v.etapa1.contratadaId ?? '')?.razaoSocial ?? '',
      ]
        .join(' ')
        .toLocaleLowerCase('pt-BR');
      return alvo.includes(termo);
    });
  };

  const renderLista = () => {
    for (const b of raiz.querySelectorAll<HTMLButtonElement>('[data-filtro]')) {
      const f = b.dataset.filtro as Filtro;
      const n = f === 'todas' ? vistorias.length : vistorias.filter((v) => v.status === f).length;
      b.setAttribute('aria-pressed', String(f === filtro));
      b.textContent = `${{ todas: 'Todas', rascunho: 'Rascunhos', concluida: 'Concluídas' }[f]} (${n})`;
    }
    const itens = filtradas();
    if (itens.length === 0) {
      lista.innerHTML = `<li class="vazio">${
        vistorias.length === 0
          ? 'Nenhuma vistoria ainda. Toque em <strong>+ Nova vistoria</strong> para começar.'
          : 'Nenhuma vistoria encontrada com esse filtro.'
      }</li>`;
      return;
    }
    lista.innerHTML = itens
      .map((v) => {
        const pend = validarVistoria(v);
        const completas = ETAPAS.filter((e) => etapaCompleta(pend, e.numero)).length;
        const contratada = mapaContratadas.get(v.etapa1.contratadaId ?? '')?.razaoSocial;
        const meta = [v.etapa1.proprietario.municipio, formatarData(v.dataVistoria), contratada]
          .filter(Boolean)
          .map(esc)
          .join(' · ');
        return `
        <li class="card vistoria-card">
          <div class="vc-principal">
            <span class="selo selo-${v.status}">${LABEL_STATUS[v.status]}</span>
            <h3>${esc(tituloVistoria(v))}</h3>
            <p class="meta">${meta || '&nbsp;'}</p>
            <div class="progresso" aria-label="${completas} de 5 etapas completas"><span style="width:${completas * 20}%"></span></div>
            <small class="meta">${completas}/5 etapas completas · atualizada em ${esc(formatarDataHora(v.atualizadoEm))}</small>
          </div>
          <div class="vc-acoes">
            <a class="btn btn-primario" href="#/vistoria/${v.id}/${v.status === 'concluida' ? 'revisao' : v.etapaAtual}">${
              v.status === 'concluida' ? 'Abrir' : 'Continuar'
            }</a>
            <a class="btn" href="#/relatorio/${v.id}">Relatório</a>
            <button class="btn btn-texto-perigo" type="button" data-excluir="${v.id}">Excluir</button>
          </div>
        </li>`;
      })
      .join('');
  };

  // Ouvintes vão no elemento da página (recriado a cada visita), nunca em `raiz`, que é reaproveitado.
  qs(raiz, '.pagina').addEventListener('click', async (e) => {
    const alvo = e.target as HTMLElement;
    const botaoFiltro = alvo.closest<HTMLButtonElement>('[data-filtro]');
    if (botaoFiltro) {
      filtro = botaoFiltro.dataset.filtro as Filtro;
      renderLista();
      return;
    }
    const excluir = alvo.closest<HTMLButtonElement>('[data-excluir]');
    if (excluir) {
      const v = vistorias.find((x) => x.id === excluir.dataset.excluir);
      if (!v) return;
      const ok = confirm(
        `Excluir a vistoria de "${tituloVistoria(v)}"?\n\nAs fotos também serão apagadas. Esta ação não pode ser desfeita.`,
      );
      if (!ok) return;
      await excluirVistoria(v.id);
      vistorias.splice(vistorias.indexOf(v), 1);
      renderLista();
      toast('Vistoria excluída.');
      return;
    }
    const acao = alvo.closest<HTMLElement>('[data-acao]')?.dataset.acao;
    if (acao === 'nova') {
      const p = await obterPerfil();
      if (!perfilCompleto(p)) {
        toast('Preencha o Perfil do Fiscal antes de criar uma vistoria.', 'erro');
        navegar('/perfil');
        return;
      }
      const v = novaVistoria(snapshotFiscal(p));
      await salvarVistoria(v);
      navegar(`/vistoria/${v.id}/1`);
    } else if (acao === 'csv') {
      const itens = filtradas();
      if (itens.length === 0) {
        toast('Nenhuma vistoria para exportar.', 'erro');
        return;
      }
      await exportarCsv(itens, `vistorias-${filtro}`);
    }
  });

  qs<HTMLInputElement>(raiz, '.busca').addEventListener('input', (e) => {
    busca = (e.target as HTMLInputElement).value;
    renderLista();
  });

  renderLista();

  // Lembrete de backup (dados só existem neste dispositivo)
  const ub = ultimoBackup();
  const dias = ub ? (Date.now() - ub.getTime()) / 86_400_000 : Infinity;
  if (vistorias.length > 0 && dias > 7) {
    const aviso = qs(raiz, '[data-aviso-backup]');
    aviso.hidden = false;
    aviso.innerHTML = `Os dados ficam <strong>somente neste dispositivo</strong>. ${
      ub ? `Último backup em ${esc(formatarDataHora(ub.toISOString()))}.` : 'Nenhum backup feito ainda.'
    } <a href="#/perfil#backup">Fazer backup agora</a>`;
  }

  const info = await infoArmazenamento();
  if (info.usadoBytes !== null && info.cotaBytes !== null) {
    qs(raiz, '[data-armazenamento]').textContent =
      `Armazenamento: ${formatarBytes(info.usadoBytes)} usados de ${formatarBytes(info.cotaBytes)} disponíveis` +
      (info.persistente === false ? ' · armazenamento não persistente (o navegador pode limpar sob pouco espaço)' : '');
  }

  return () => undefined;
}
