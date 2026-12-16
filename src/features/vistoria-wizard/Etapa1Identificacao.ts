import type { RenderEtapa } from './WizardController';
import { esc, qs, toast } from '../../lib/dom';
import { campoTexto, vincularFormulario } from '../../lib/form';
import { formatarCpfCnpj, validarCpfCnpj } from '../../lib/documentos';
import { perfilCompleto, snapshotFiscal } from '../../models/fiscal';
import { descreverRegistro, novoResponsavelTecnico } from '../../models/responsavelTecnico';
import { novaContratada } from '../../models/contratada';
import { dialogoContratada, dialogoResponsavelTecnico } from '../cadastros/dialogosCadastro';

export const renderEtapa1: RenderEtapa = (ctx) => {
  const { raiz, vistoria: v, contratadas, rts } = ctx;
  const e1 = v.etapa1;

  raiz.innerHTML = `
    <h2 class="etapa-titulo" tabindex="-1"><span class="etapa-num">1</span> Identificação</h2>

    <fieldset class="card">
      <legend>Fiscal responsável</legend>
      <div class="fiscal-resumo"></div>
      <button type="button" class="btn btn-pequeno" data-acao="atualizar-fiscal">Atualizar com dados do Perfil</button>
    </fieldset>

    <fieldset class="card">
      <legend>Vistoria</legend>
      <div class="grade-2">
        ${campoTexto('Data da vistoria', 'dataVistoria', { tipo: 'date', obrigatorio: true })}
      </div>
    </fieldset>

    <fieldset class="card">
      <legend>Contratada e responsável técnico</legend>
      <div class="grade-2">
        <div class="campo"><label for="sel-contratada">Contratada <span class="obrig">*</span></label>
          <div class="campo-com-acao">
            <select data-bind="etapa1.contratadaId" data-type="nullable" id="sel-contratada"></select>
            <button type="button" class="btn" data-acao="nova-contratada" title="Cadastrar nova contratada">+ Nova</button>
          </div>
        </div>
        <div class="campo"><label for="sel-rt">Responsável técnico <span class="obrig">*</span></label>
          <div class="campo-com-acao">
            <select data-bind="etapa1.responsavelTecnicoId" data-type="nullable" id="sel-rt"></select>
            <button type="button" class="btn" data-acao="novo-rt" title="Cadastrar novo responsável técnico">+ Novo</button>
          </div>
        </div>
      </div>
      <p class="dica">Não está na lista? Use <strong>+ Nova</strong> / <strong>+ Novo</strong>: o cadastro fica salvo para as próximas vistorias.</p>
    </fieldset>

    <fieldset class="card">
      <legend>Proprietário / imóvel</legend>
      <div class="grade-2">
        ${campoTexto('Nome do proprietário', 'etapa1.proprietario.nome', { obrigatorio: true, classe: 'campo-largo' })}
        <label class="campo"><span>CPF / CNPJ</span>
          <input type="text" data-bind="etapa1.proprietario.cpfCnpj" id="cpf-cnpj" inputmode="text" autocomplete="off">
          <small class="erro-campo" hidden>CPF/CNPJ inválido — confira os dígitos.</small>
        </label>
        ${campoTexto('Telefone', 'etapa1.proprietario.telefone', { tipo: 'tel' })}
        ${campoTexto('Município', 'etapa1.proprietario.municipio')}
        ${campoTexto('Nº de moradores (permanentes)', 'etapa1.moradores', { attrs: 'data-type="number" inputmode="numeric"' })}
        ${campoTexto('Endereço / denominação do imóvel', 'etapa1.proprietario.endereco', { classe: 'campo-largo', placeholder: 'Ex.: Sítio Boa Esperança, Bairro dos Pires' })}
      </div>
    </fieldset>

    <fieldset class="card">
      <legend>Anotações de Responsabilidade Técnica</legend>
      <div class="grade-2">
        ${campoTexto('ART de projeto (nº)', 'etapa1.artProjeto')}
        ${campoTexto('ART de execução (nº)', 'etapa1.artExecucao')}
      </div>
    </fieldset>`;

  const resumoFiscal = qs(raiz, '.fiscal-resumo');
  const renderFiscal = () => {
    const f = e1.fiscal;
    resumoFiscal.innerHTML = f.nome
      ? `<p><strong>${esc(f.nome)}</strong> — matrícula ${esc(f.matricula)}<br>
         <span class="meta">${[f.cargo, f.unidade].filter(Boolean).map(esc).join(' · ')}</span></p>`
      : `<p class="aviso aviso-alerta">Fiscal não preenchido. <a href="#/perfil">Configure o Perfil do Fiscal</a>.</p>`;
  };
  renderFiscal();

  const selContratada = qs<HTMLSelectElement>(raiz, '#sel-contratada');
  const preencherContratadas = () => {
    selContratada.innerHTML =
      `<option value="">— selecione —</option>` +
      contratadas.map((c) => `<option value="${c.id}">${esc(c.razaoSocial)}</option>`).join('');
    selContratada.value = e1.contratadaId ?? '';
  };
  preencherContratadas();

  const selRt = qs<HTMLSelectElement>(raiz, '#sel-rt');
  const preencherRTs = () => {
    const cid = e1.contratadaId;
    const lista = rts.filter((r) => !cid || r.contratadaId === cid || r.contratadaId === null);
    selRt.innerHTML =
      `<option value="">— selecione —</option>` +
      lista
        .map((r) => `<option value="${r.id}">${esc(r.nome)}${descreverRegistro(r) ? ` (${esc(descreverRegistro(r))})` : ''}</option>`)
        .join('');
    if (e1.responsavelTecnicoId && !lista.some((r) => r.id === e1.responsavelTecnicoId)) {
      e1.responsavelTecnicoId = null;
      return true;
    }
    selRt.value = e1.responsavelTecnicoId ?? '';
    return false;
  };
  preencherRTs();

  vincularFormulario(raiz, v, () => ctx.alterou());

  selContratada.addEventListener('change', () => {
    if (preencherRTs()) ctx.alterou();
  });

  // Cadastro sem sair da vistoria: salva na lista geral e já seleciona.
  // `contratadas`/`rts` são as listas do WizardController: a Revisão também enxerga o novo item.
  qs(raiz, '[data-acao="nova-contratada"]').addEventListener('click', async () => {
    const nova = await dialogoContratada(raiz, novaContratada());
    if (!nova) return;
    contratadas.push(nova);
    contratadas.sort((a, b) => a.razaoSocial.localeCompare(b.razaoSocial, 'pt-BR'));
    e1.contratadaId = nova.id;
    preencherContratadas();
    preencherRTs();
    ctx.alterou(true);
  });

  qs(raiz, '[data-acao="novo-rt"]').addEventListener('click', async () => {
    const novo = await dialogoResponsavelTecnico(raiz, { ...novoResponsavelTecnico(), contratadaId: e1.contratadaId }, contratadas);
    if (!novo) return;
    rts.push(novo);
    rts.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    if (novo.contratadaId && !e1.contratadaId) {
      e1.contratadaId = novo.contratadaId;
      preencherContratadas();
    }
    e1.responsavelTecnicoId = novo.id;
    if (preencherRTs()) toast('O RT cadastrado é de outra contratada e não foi selecionado.', 'erro');
    ctx.alterou(true);
  });

  const cpf = qs<HTMLInputElement>(raiz, '#cpf-cnpj');
  const erroCpf = qs(raiz, '.erro-campo');
  const validarDoc = () => {
    erroCpf.hidden = validarCpfCnpj(cpf.value) !== false;
  };
  cpf.addEventListener('blur', () => {
    const formatado = formatarCpfCnpj(cpf.value);
    if (formatado !== cpf.value) {
      cpf.value = formatado;
      e1.proprietario.cpfCnpj = formatado;
      ctx.alterou();
    }
    validarDoc();
  });
  validarDoc();

  qs(raiz, '[data-acao="atualizar-fiscal"]').addEventListener('click', () => {
    if (!perfilCompleto(ctx.perfil)) {
      toast('Perfil do Fiscal incompleto.', 'erro');
      return;
    }
    e1.fiscal = snapshotFiscal(ctx.perfil);
    renderFiscal();
    ctx.alterou(true);
    toast('Dados do fiscal atualizados.', 'sucesso');
  });
};
