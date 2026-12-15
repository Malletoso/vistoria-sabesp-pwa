import type { Contratada, ResponsavelTecnico } from '../../types';
import type { Limpeza } from '../../router';
import {
  excluirContratada,
  excluirResponsavelTecnico,
  listarContratadas,
  listarResponsaveisTecnicos,
  listarVistorias,
  salvarContratada,
  salvarResponsavelTecnico,
} from '../../db';
import { esc, qs, toast } from '../../lib/dom';
import { campoTexto, opcoesSelect, vincularFormulario } from '../../lib/form';
import { formatarCpfCnpj, validarCnpj } from '../../lib/documentos';
import { novaContratada } from '../../models/contratada';
import { LABEL_CONSELHO, descreverRegistro, novoResponsavelTecnico } from '../../models/responsavelTecnico';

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
    <dialog class="dialogo" id="dlg-cadastro">
      <form id="form-cadastro" novalidate></form>
    </dialog>
  </section>`;

  const dlg = qs<HTMLDialogElement>(raiz, '#dlg-cadastro');
  const form = qs<HTMLFormElement>(raiz, '#form-cadastro');
  // Capturados agora: se o usuário sair da tela durante um recarregamento, nada quebra.
  const listaContratadas = qs(raiz, '[data-lista="contratadas"]');
  const listaRts = qs(raiz, '[data-lista="rts"]');
  let aoSalvar: (() => Promise<boolean>) | null = null;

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

  function abrirDialogo(titulo: string, corpo: string, alvo: object, salvar: () => Promise<boolean>) {
    form.innerHTML = `
      <h2>${esc(titulo)}</h2>
      <div class="grade-2">${corpo}</div>
      <div class="form-acoes">
        <button type="button" class="btn" data-cancelar>Cancelar</button>
        <button type="submit" class="btn btn-primario">Salvar</button>
      </div>`;
    vincularFormulario(form, alvo, () => undefined);
    aoSalvar = salvar;
    qs(form, '[data-cancelar]').addEventListener('click', () => dlg.close());
    dlg.showModal();
    form.querySelector<HTMLInputElement>('input')?.focus();
  }

  function editarContratada(c: Contratada) {
    const rascunho = { ...c };
    abrirDialogo(
      c.razaoSocial ? 'Editar contratada' : 'Nova contratada',
      `${campoTexto('Razão social', 'razaoSocial', { obrigatorio: true, classe: 'campo-largo' })}
       ${campoTexto('CNPJ', 'cnpj', { placeholder: '00.000.000/0000-00' })}
       ${campoTexto('Nº do contrato', 'numeroContrato')}
       ${campoTexto('Telefone', 'telefone', { tipo: 'tel' })}
       ${campoTexto('E-mail', 'email', { tipo: 'email' })}`,
      rascunho,
      async () => {
        if (!rascunho.razaoSocial.trim()) {
          toast('Informe a razão social.', 'erro');
          return false;
        }
        if (rascunho.cnpj.trim()) {
          if (!validarCnpj(rascunho.cnpj)) {
            toast('CNPJ inválido (confira os dígitos).', 'erro');
            return false;
          }
          rascunho.cnpj = formatarCpfCnpj(rascunho.cnpj);
        }
        await salvarContratada(rascunho);
        return true;
      },
    );
  }

  function editarRT(r: ResponsavelTecnico) {
    const rascunho = { ...r };
    const opcoesContratadas = Object.fromEntries(contratadas.map((c) => [c.id, c.razaoSocial]));
    abrirDialogo(
      r.nome ? 'Editar responsável técnico' : 'Novo responsável técnico',
      `${campoTexto('Nome', 'nome', { obrigatorio: true, classe: 'campo-largo' })}
       <label class="campo"><span>Conselho</span><select data-bind="conselho">${opcoesSelect(LABEL_CONSELHO, null)}</select></label>
       ${campoTexto('Nº de registro', 'registro', { obrigatorio: true })}
       <label class="campo campo-largo"><span>Contratada vinculada</span><select data-bind="contratadaId" data-type="nullable">${opcoesSelect(opcoesContratadas, '— nenhuma —')}</select></label>
       ${campoTexto('Telefone', 'telefone', { tipo: 'tel' })}
       ${campoTexto('E-mail', 'email', { tipo: 'email' })}`,
      rascunho,
      async () => {
        if (!rascunho.nome.trim() || !rascunho.registro.trim()) {
          toast('Informe nome e nº de registro.', 'erro');
          return false;
        }
        await salvarResponsavelTecnico(rascunho);
        return true;
      },
    );
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (aoSalvar && (await aoSalvar())) {
      dlg.close();
      toast('Cadastro salvo.', 'sucesso');
      await recarregar();
    }
  });

  // Ouvintes vão no elemento da página (recriado a cada visita), nunca em `raiz`, que é reaproveitado.
  qs(raiz, '.pagina').addEventListener('click', async (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!el) return;
    const d = el.dataset;
    if (d.novo === 'contratada') editarContratada(novaContratada());
    else if (d.novo === 'rt') editarRT(novoResponsavelTecnico());
    else if (d.editarContratada) {
      const c = contratadas.find((x) => x.id === d.editarContratada);
      if (c) editarContratada(c);
    } else if (d.editarRt) {
      const r = rts.find((x) => x.id === d.editarRt);
      if (r) editarRT(r);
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
    if (dlg.open) dlg.close();
  };
}
