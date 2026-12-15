import './app.css';
import { registerSW } from 'virtual:pwa-register';
import { aoNavegar, iniciarRoteador, rota } from './router';
import { qs, toast } from './lib/dom';
import { limparFotosOrfas } from './db';
import { solicitarPersistencia } from './lib/backup';
import { renderDashboard } from './features/dashboard/DashboardView';
import { renderPerfil } from './features/perfil-fiscal/PerfilView';
import { renderCadastros } from './features/cadastros/CadastrosView';
import { renderWizard } from './features/vistoria-wizard/WizardController';
import { renderRelatorio } from './features/relatorio/RelatorioView';
import { renderModeloRelatorio } from './features/relatorio/ModeloRelatorio';

const app = document.getElementById('app')!;
app.innerHTML = `
  <header class="topo no-print">
    <a class="marca" href="#/">
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M12 2.5c-3.6 4.4-6.5 8.1-6.5 11.4a6.5 6.5 0 0 0 13 0C18.5 10.6 15.6 6.9 12 2.5Z"/></svg>
      <span>Vistorias Rurais</span>
    </a>
    <nav class="menu" aria-label="Principal">
      <a href="#/" data-nav="/">Vistorias</a>
      <a href="#/cadastros" data-nav="/cadastros">Cadastros</a>
      <a href="#/perfil" data-nav="/perfil">Perfil</a>
    </nav>
    <span class="selo-offline" hidden>Offline</span>
  </header>
  <main id="view" class="view"></main>
  <div id="toasts" aria-live="polite"></div>
`;

rota('/', renderDashboard);
rota('/perfil', renderPerfil);
rota('/cadastros', renderCadastros);
rota('/vistoria/:id', renderWizard);
rota('/vistoria/:id/:etapa', renderWizard);
rota('/relatorio/:id', renderRelatorio);
rota('/modelo-relatorio', renderModeloRelatorio);

aoNavegar((caminho) => {
  for (const a of app.querySelectorAll<HTMLAnchorElement>('[data-nav]')) {
    const alvo = a.dataset.nav!;
    const ativo = alvo === '/' ? caminho === '/' || caminho.startsWith('/vistoria') : caminho.startsWith(alvo);
    a.classList.toggle('ativo', ativo);
    if (ativo) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
});

iniciarRoteador(qs(app, '#view'));

// Indicador offline
const seloOffline = qs(app, '.selo-offline');
const atualizarConexao = () => (seloOffline.hidden = navigator.onLine);
window.addEventListener('online', atualizarConexao);
window.addEventListener('offline', atualizarConexao);
atualizarConexao();

// Service worker: atualização só quando o usuário aceitar (nunca recarrega no meio de uma vistoria).
const atualizarSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    const barra = document.createElement('div');
    barra.className = 'barra-atualizacao no-print';
    barra.innerHTML = `<span>Nova versão do aplicativo disponível.</span>
      <button class="btn btn-primario" type="button">Atualizar agora</button>`;
    barra.querySelector('button')!.addEventListener('click', () => void atualizarSW(true));
    document.body.append(barra);
  },
  onOfflineReady() {
    toast('Aplicativo pronto para uso offline.', 'sucesso');
  },
});

void solicitarPersistencia();
void limparFotosOrfas().then((n) => n && console.info(`${n} foto(s) órfã(s) removida(s).`));
