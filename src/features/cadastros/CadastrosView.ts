import type { Contratada, ResponsavelTecnico } from '../../types';
import type { Limpeza } from '../../router';
import {
  excluirContratada,
  excluirResponsavelTecnico,
  listarContratadas,
  listarResponsaveisTecnicos,
  listarVistorias,
  salvarResponsavelTecnico,
} from '../../db';
import { esc, qs, toast } from '../../lib/dom';
import { novaContratada } from '../../models/contratada';
import { descreverRegistro, novoResponsavelTecnico } from '../../models/responsavelTecnico';
import { dialogoContratada, dialogoResponsavelTecnico } from './dialogosCadastro';

export async function renderCadastros(raiz: HTMLElement): Promise<Limpeza> {
  let contratadas: Contratada[] = [];
  let rts: ResponsavelTecnico[] = [];

  raiz.innerHTML = `
  <section class="pagina">
    <div class="pagina-cabecalho">
      <div>
        <h1>Cadastros</h1>
        <p class="sub">Empresas contratadas e responsáveis técnicos usados nas vistorias.</p>
      </div>
    </div>
    <div class="grade-cadastros">
      <section class="card">
        <div class="card-cab"><h2>Contratadas</h2><button class="btn btn-primario" type="button" data-novo="contratada">+ Nova</button></div>
        <ul class="lista-simples" data-lista="contratadas"></ul>
      </section>
      <section class="card">
        <div class="card-cab"><h2>Responsáveis técnicos</h2><button class="btn btn-primario" type="button" data-novo="rt">+ Novo</button></div>
        <ul class="lista-simples" data-lista="rts"></ul>
      </section>
    </div>
  </section>`;

  const pagina = qs(raiz, '.pagina');
  // Capturados agora: se o usuário sair da tela durante um recarregamento, nada quebra.
  const listaContratadas = qs(raiz, '[data-lista="contratadas"]');
  const listaRts = qs(raiz, '[data-lista="rts"]');

  async function recarregar() {
    [contratadas, rts] = await Promise.all([listarContratadas(), listarResponsaveisTecnicos()]);
    const nomeContratada = (id: string | null) => contratadas.find((c) => c.id === id)?.razaoSocial ?? '';
    listaContratadas.innerHTML =
      contratadas
        .map(
          (c) => `<li>
          <div><strong>${esc(c.razaoSocial)}</strong>
          <small class="meta">${[c.cnpj && `CNPJ ${c.cnpj}`, c.numeroContrato && `Contrato ${c.numeroContrato}`].filter(Boolean).map(esc).join(' · ')}</small></div>
          <div class="acoes-linha"><button class="btn btn-pequeno" type="button" data-editar-contratada="${c.id}">Editar</button>
          <button class="btn btn-pequeno btn-texto-perigo" type="button" data-excluir-contratada="${c.id}">Excluir</button></div>
        </li>`,
        )
        .join('') || '<li class="vazio">Nenhuma contratada cadastrada.</li>';
    listaRts.innerHTML =
      rts
        .map(
          (r) => `<li>
          <div><strong>${esc(r.nome)}</strong>
          <small class="meta">${[descreverRegistro(r), nomeContratada(r.contratadaId)].filter(Boolean).map(esc).join(' · ')}</small></div>
          <div class="acoes-linha"><button class="btn btn-pequeno" type="button" data-editar-rt="${r.id}">Editar</button>
          <button class="btn btn-pequeno btn-texto-perigo" type="button" data-excluir-rt="${r.id}">Excluir</button></div>
        </li>`,
        )
        .join('') || '<li class="vazio">Nenhum responsável técnico cadastrado.</li>';
  }

  const aposDialogo = async (salvo: unknown) => {
    if (salvo) await recarregar();
  };

  // Ouvintes vão no elemento da página (recriado a cada visita), nunca em `raiz`, que é reaproveitado.
  pagina.addEventListener('click', async (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!el || el.closest('dialog')) return;
    const d = el.dataset;
    if (d.novo === 'contratada') await aposDialogo(await dialogoContratada(pagina, novaContratada()));
    else if (d.novo === 'rt') await aposDialogo(await dialogoResponsavelTecnico(pagina, novoResponsavelTecnico(), contratadas));
    else if (d.editarContratada) {
      const c = contratadas.find((x) => x.id === d.editarContratada);
      if (c) await aposDialogo(await dialogoContratada(pagina, c));
    } else if (d.editarRt) {
      const r = rts.find((x) => x.id === d.editarRt);
      if (r) await aposDialogo(await dialogoResponsavelTecnico(pagina, r, contratadas));
    } else if (d.excluirContratada) {
      const id = d.excluirContratada;
      const vistorias = await listarVistorias();
      const usos = vistorias.filter((v) => v.etapa1.contratadaId === id).length;
      if (usos > 0) {
        toast(`Não é possível excluir: a contratada está em ${usos} vistoria(s).`, 'erro');
        return;
      }
      if (!confirm('Excluir esta contratada? Os RTs vinculados ficarão sem contratada.')) return;
      for (const r of rts.filter((x) => x.contratadaId === id)) {
        await salvarResponsavelTecnico({ ...r, contratadaId: null });
      }
      await excluirContratada(id);
      await recarregar();
    } else if (d.excluirRt) {
      const id = d.excluirRt;
      const vistorias = await listarVistorias();
      const usos = vistorias.filter((v) => v.etapa1.responsavelTecnicoId === id).length;
      if (usos > 0) {
        toast(`Não é possível excluir: o RT está em ${usos} vistoria(s).`, 'erro');
        return;
      }
      if (!confirm('Excluir este responsável técnico?')) return;
      await excluirResponsavelTecnico(id);
      await recarregar();
    }
  });

  await recarregar();
  return () => {
    pagina.querySelector('dialog')?.close();
  };
}
