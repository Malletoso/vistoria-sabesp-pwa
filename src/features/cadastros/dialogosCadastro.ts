import type { Contratada, ResponsavelTecnico } from '../../types';
import { salvarContratada, salvarResponsavelTecnico } from '../../db';
import { esc, qs, toast } from '../../lib/dom';
import { campoTexto, opcoesSelect, vincularFormulario } from '../../lib/form';
import { formatarCpfCnpj, validarCnpj } from '../../lib/documentos';
import { LABEL_CONSELHO } from '../../models/responsavelTecnico';

/**
 * Diálogos de cadastro de contratada e de responsável técnico, usados na tela de Cadastros
 * e direto na Etapa 1 da vistoria (sem sair do formulário).
 *
 * O <dialog> é criado dentro de `host`: se a tela for trocada com ele aberto, some junto.
 * Resolve com o registro salvo, ou null se o usuário cancelar.
 */
function abrirDialogo<T extends object>(
  host: HTMLElement,
  titulo: string,
  corpo: string,
  rascunho: T,
  salvar: () => Promise<boolean>,
): Promise<T | null> {
  const dlg = document.createElement('dialog');
  dlg.className = 'dialogo';
  dlg.innerHTML = `
    <form novalidate>
      <h2>${esc(titulo)}</h2>
      <div class="grade-2">${corpo}</div>
      <div class="form-acoes">
        <button type="button" class="btn" data-cancelar>Cancelar</button>
        <button type="submit" class="btn btn-primario">Salvar</button>
      </div>
    </form>`;
  host.append(dlg);
  const form = qs<HTMLFormElement>(dlg, 'form');
  vincularFormulario(form, rascunho, () => undefined);

  return new Promise((resolver) => {
    let salvo = false;
    let salvando = false;
    dlg.addEventListener('close', () => {
      dlg.remove();
      resolver(salvo ? rascunho : null);
    });
    qs(form, '[data-cancelar]').addEventListener('click', () => dlg.close());
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (salvando) return;
      salvando = true;
      try {
        if (await salvar()) {
          salvo = true;
          toast('Cadastro salvo.', 'sucesso');
          dlg.close();
        }
      } catch (erro) {
        toast(`Não foi possível salvar: ${(erro as Error).message}`, 'erro', 7000);
      } finally {
        salvando = false;
      }
    });
    dlg.showModal();
    form.querySelector<HTMLInputElement>('input')?.focus();
  });
}

export function dialogoContratada(host: HTMLElement, c: Contratada): Promise<Contratada | null> {
  const rascunho = { ...c };
  return abrirDialogo(
    host,
    c.razaoSocial ? 'Editar contratada' : 'Nova contratada',
    `${campoTexto('Razão social', 'razaoSocial', { obrigatorio: true, classe: 'campo-largo' })}
     ${campoTexto('CNPJ', 'cnpj', { placeholder: '00.000.000/0000-00' })}
     ${campoTexto('Nº do contrato', 'numeroContrato')}
     ${campoTexto('Telefone', 'telefone', { tipo: 'tel' })}
     ${campoTexto('E-mail', 'email', { tipo: 'email' })}`,
    rascunho,
    async () => {
      rascunho.razaoSocial = rascunho.razaoSocial.trim();
      if (!rascunho.razaoSocial) {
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

export function dialogoResponsavelTecnico(
  host: HTMLElement,
  r: ResponsavelTecnico,
  contratadas: Contratada[],
): Promise<ResponsavelTecnico | null> {
  const rascunho = { ...r };
  const opcoesContratadas = Object.fromEntries(contratadas.map((c) => [c.id, c.razaoSocial]));
  return abrirDialogo(
    host,
    r.nome ? 'Editar responsável técnico' : 'Novo responsável técnico',
    `${campoTexto('Nome', 'nome', { obrigatorio: true, classe: 'campo-largo' })}
     <label class="campo"><span>Conselho</span><select data-bind="conselho">${opcoesSelect(LABEL_CONSELHO, null)}</select></label>
     ${campoTexto('Nº de registro', 'registro', { obrigatorio: true })}
     <label class="campo campo-largo"><span>Contratada vinculada</span><select data-bind="contratadaId" data-type="nullable">${opcoesSelect(opcoesContratadas, '— nenhuma —')}</select></label>
     ${campoTexto('Telefone', 'telefone', { tipo: 'tel' })}
     ${campoTexto('E-mail', 'email', { tipo: 'email' })}`,
    rascunho,
    async () => {
      rascunho.nome = rascunho.nome.trim();
      rascunho.registro = rascunho.registro.trim();
      if (!rascunho.nome || !rascunho.registro) {
        toast('Informe nome e nº de registro.', 'erro');
        return false;
      }
      await salvarResponsavelTecnico(rascunho);
      return true;
    },
  );
}
