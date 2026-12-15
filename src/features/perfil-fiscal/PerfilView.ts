import type { Limpeza } from '../../router';
import { obterConfigRelatorio, obterPerfil, salvarConfigRelatorio, salvarPerfil } from '../../db';
import { adiar, esc, qs, toast } from '../../lib/dom';
import { prepararLogotipo } from '../../lib/image';
import { campoTexto, vincularFormulario } from '../../lib/form';
import { formatarBytes, formatarDataHora } from '../../lib/format';
import { exportarBackup, infoArmazenamento, restaurarBackup, ultimoBackup } from '../../lib/backup';
import { perfilVazio } from '../../models/fiscal';

export async function renderPerfil(raiz: HTMLElement): Promise<Limpeza> {
  const perfil = (await obterPerfil()) ?? perfilVazio();
  let alterado = false;

  raiz.innerHTML = `
  <section class="pagina pagina-estreita">
    <h1>Perfil do Fiscal</h1>
    <p class="sub">Identifica o fiscal nas vistorias e relatórios. Fica salvo somente neste dispositivo.</p>

    <form class="card" id="form-perfil" novalidate>
      <div class="grade-2">
        ${campoTexto('Nome completo', 'nome', { obrigatorio: true, attrs: 'autocomplete="name"' })}
        ${campoTexto('Matrícula', 'matricula', { obrigatorio: true })}
        ${campoTexto('Cargo / função', 'cargo', { placeholder: 'Ex.: Técnico de Sistemas de Saneamento' })}
        ${campoTexto('Unidade / gerência', 'unidade')}
        ${campoTexto('E-mail', 'email', { tipo: 'email', attrs: 'autocomplete="email"' })}
        ${campoTexto('Telefone', 'telefone', { tipo: 'tel', attrs: 'autocomplete="tel"' })}
      </div>
      <div class="form-acoes">
        <span class="meta" data-atualizado>${perfil.nome ? `Atualizado em ${esc(formatarDataHora(perfil.atualizadoEm))}` : ''}</span>
        <button type="submit" class="btn btn-primario btn-grande">Salvar perfil</button>
      </div>
    </form>

    <section class="card" id="cabecalho">
      <h2>Cabeçalho do relatório</h2>
      <p class="dica">O logotipo e os textos aparecem no topo de todas as páginas do relatório.</p>
      <div class="logo-config">
        <div class="logo-preview" data-logo-preview></div>
        <div class="acoes-linha">
          <label class="btn">Escolher logotipo…<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden data-logo></label>
          <button type="button" class="btn btn-texto-perigo" data-acao="remover-logo">Remover</button>
        </div>
      </div>
      <form class="grade-2" id="form-cabecalho" novalidate>
        ${campoTexto('Linha 1 — instituição', 'cabecalhoLinha1', { placeholder: 'Ex.: nome da empresa ou órgão' })}
        ${campoTexto('Linha 2 — unidade / área', 'cabecalhoLinha2', { placeholder: 'Ex.: Diretoria / Unidade de Negócio' })}
      </form>
      <p class="dica">Prefira PNG com fundo transparente, na horizontal. Os textos são opcionais.
        <span data-cabecalho-status></span> · <a href="#/modelo-relatorio">Ver no modelo de relatório</a></p>
    </section>

    <section class="card" id="backup">
      <h2>Dados e backup</h2>
      <p>Não há servidor: <strong>tudo fica apenas neste navegador</strong>. Se o navegador for limpo ou o
      dispositivo for perdido, os dados se perdem. Exporte um backup com frequência e guarde o arquivo em
      local seguro (ex.: Google Drive).</p>
      <p class="meta" data-ultimo-backup></p>
      <p class="meta" data-armazenamento></p>
      <div class="acoes-linha">
        <button type="button" class="btn btn-primario" data-acao="exportar">Exportar backup (.json)</button>
        <label class="btn">Restaurar backup…<input type="file" accept="application/json,.json" hidden data-restaurar></label>
      </div>
      <p class="dica">A restauração <strong>mescla</strong> o backup com os dados atuais: registros com o mesmo
      identificador são substituídos pelos do arquivo; os demais são mantidos.</p>
    </section>
  </section>`;

  const form = qs<HTMLFormElement>(raiz, '#form-perfil');
  vincularFormulario(form, perfil, () => (alterado = true));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!perfil.nome.trim() || !perfil.matricula.trim()) {
      toast('Nome e matrícula são obrigatórios.', 'erro');
      return;
    }
    await salvarPerfil(perfil);
    alterado = false;
    qs(raiz, '[data-atualizado]').textContent = `Atualizado em ${formatarDataHora(new Date().toISOString())}`;
    toast('Perfil salvo. Novas vistorias usarão estes dados.', 'sucesso');
  });

  const atualizarInfo = async () => {
    const ub = ultimoBackup();
    qs(raiz, '[data-ultimo-backup]').textContent = ub
      ? `Último backup exportado em ${formatarDataHora(ub.toISOString())}.`
      : 'Nenhum backup exportado neste dispositivo.';
    const info = await infoArmazenamento();
    if (info.usadoBytes !== null && info.cotaBytes !== null) {
      qs(raiz, '[data-armazenamento]').textContent =
        `Espaço usado: ${formatarBytes(info.usadoBytes)} de ${formatarBytes(info.cotaBytes)}.` +
        (info.persistente ? ' Armazenamento persistente ativo.' : '');
    }
  };
  void atualizarInfo();

  qs(raiz, '[data-acao="exportar"]').addEventListener('click', async (e) => {
    const botao = e.currentTarget as HTMLButtonElement;
    botao.disabled = true;
    botao.textContent = 'Gerando backup…';
    try {
      await exportarBackup();
      toast('Backup exportado.', 'sucesso');
      void atualizarInfo();
    } catch (erro) {
      toast(`Falha ao exportar: ${(erro as Error).message}`, 'erro');
    } finally {
      botao.disabled = false;
      botao.textContent = 'Exportar backup (.json)';
    }
  });

  qs<HTMLInputElement>(raiz, '[data-restaurar]').addEventListener('change', async (e) => {
    const input = e.target as HTMLInputElement;
    const arquivo = input.files?.[0];
    input.value = '';
    if (!arquivo) return;
    if (!confirm(`Restaurar o backup "${arquivo.name}"?\n\nRegistros com o mesmo identificador serão substituídos.`)) return;
    try {
      const r = await restaurarBackup(arquivo);
      toast(
        `Backup restaurado: ${r.vistorias} vistoria(s), ${r.fotos} foto(s), ${r.contratadas} contratada(s), ${r.responsaveisTecnicos} RT(s).`,
        'sucesso',
        6000,
      );
      setTimeout(() => location.reload(), 1200);
    } catch (erro) {
      toast(`Falha ao restaurar: ${(erro as Error).message}`, 'erro', 8000);
    }
  });

  // --- Cabeçalho do relatório -------------------------------------------------
  const config = await obterConfigRelatorio();
  const preview = qs(raiz, '[data-logo-preview]');
  const statusCabecalho = qs(raiz, '[data-cabecalho-status]');
  const renderLogo = () => {
    preview.innerHTML = config.logoDataUrl
      ? `<img src="${config.logoDataUrl}" alt="Logotipo atual">`
      : '<span class="meta">Sem logotipo</span>';
    qs<HTMLButtonElement>(raiz, '[data-acao="remover-logo"]').disabled = !config.logoDataUrl;
  };
  const salvarCabecalho = async () => {
    await salvarConfigRelatorio(config);
    statusCabecalho.textContent = '✓ Cabeçalho salvo.';
  };
  const salvarCabecalhoAdiado = adiar(salvarCabecalho, 600);
  vincularFormulario(qs(raiz, '#form-cabecalho'), config, () => {
    statusCabecalho.textContent = '';
    salvarCabecalhoAdiado();
  });
  renderLogo();

  qs<HTMLInputElement>(raiz, '[data-logo]').addEventListener('change', async (e) => {
    const input = e.target as HTMLInputElement;
    const arquivo = input.files?.[0];
    input.value = '';
    if (!arquivo) return;
    try {
      config.logoDataUrl = await prepararLogotipo(arquivo);
      renderLogo();
      await salvarCabecalho();
      toast('Logotipo salvo.', 'sucesso');
    } catch (erro) {
      toast(`Não foi possível usar esta imagem: ${(erro as Error).message}`, 'erro', 7000);
    }
  });
  qs(raiz, '[data-acao="remover-logo"]').addEventListener('click', async () => {
    if (!confirm('Remover o logotipo do cabeçalho do relatório?')) return;
    config.logoDataUrl = null;
    renderLogo();
    await salvarCabecalho();
  });

  const ancora = location.hash.split('#')[2];
  if (ancora === 'backup' || ancora === 'cabecalho') qs(raiz, `#${ancora}`).scrollIntoView();

  return async () => {
    await salvarCabecalhoAdiado.flush();
    if (alterado && perfil.nome.trim() && perfil.matricula.trim()) await salvarPerfil(perfil);
  };
}
