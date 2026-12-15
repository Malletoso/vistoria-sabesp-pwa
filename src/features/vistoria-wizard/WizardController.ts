import type { Contratada, FiscalProfile, NumeroEtapa, ResponsavelTecnico, Vistoria } from '../../types';
import type { Limpeza, Parametros } from '../../router';
import { substituirCaminho } from '../../router';
import {
  listarContratadas,
  listarResponsaveisTecnicos,
  obterPerfil,
  obterVistoria,
  salvarVistoria,
} from '../../db';
import { adiar, esc, qs, toast } from '../../lib/dom';
import { atualizarCondicionais } from '../../lib/form';
import { ETAPAS, etapaCompleta, tituloVistoria, validarVistoria } from '../../models/vistoria';
import { renderEtapa1 } from './Etapa1Identificacao';
import { renderEtapa2 } from './Etapa2Localizacao';
import { renderEtapa3 } from './Etapa3Captacao';
import { renderEtapa4 } from './Etapa4Utilizacao';
import { renderEtapa5 } from './Etapa5Efluentes';
import { renderRevisao } from './Revisao';

export type Passo = NumeroEtapa | 'revisao';

export interface EtapaContexto {
  raiz: HTMLElement;
  vistoria: Vistoria;
  contratadas: Contratada[];
  rts: ResponsavelTecnico[];
  perfil: FiscalProfile | undefined;
  /** Marca alteração e agenda auto-salvamento. `imediato` salva sem esperar o debounce. */
  alterou: (imediato?: boolean) => void;
  irPara: (passo: Passo) => void;
}

export type RenderEtapa = (ctx: EtapaContexto) => (() => void) | void;

const RENDER: Record<Passo, RenderEtapa> = {
  1: renderEtapa1,
  2: renderEtapa2,
  3: renderEtapa3,
  4: renderEtapa4,
  5: renderEtapa5,
  revisao: renderRevisao,
};

const PASSOS: Passo[] = [1, 2, 3, 4, 5, 'revisao'];

function lerPasso(valor: string | undefined): Passo | null {
  if (valor === 'revisao') return 'revisao';
  const n = Number(valor);
  return n >= 1 && n <= 5 ? (n as NumeroEtapa) : null;
}

export async function renderWizard(raiz: HTMLElement, params: Parametros): Promise<Limpeza> {
  const id = params.id!;
  const [vistoria, contratadas, rts, perfil] = await Promise.all([
    obterVistoria(id),
    listarContratadas(),
    listarResponsaveisTecnicos(),
    obterPerfil(),
  ]);
  if (!vistoria) {
    raiz.innerHTML = `<section class="pagina"><div class="aviso aviso-erro">Vistoria não encontrada.</div><a class="btn" href="#/">Voltar</a></section>`;
    return () => undefined;
  }

  let passo: Passo = lerPasso(params.etapa) ?? vistoria.etapaAtual ?? 1;
  let limparEtapa: (() => void) | void;

  raiz.innerHTML = `
  <div class="wizard">
    <aside class="wizard-lateral" aria-label="Etapas da vistoria">
      <a href="#/" class="link-voltar">← Vistorias</a>
      <p class="wizard-titulo"></p>
      <ol class="stepper"></ol>
      <p class="atalhos">Atalhos: <kbd>Alt</kbd>+<kbd>→</kbd> próxima · <kbd>Alt</kbd>+<kbd>←</kbd> anterior ·
      <kbd>Alt</kbd>+<kbd>1</kbd>…<kbd>6</kbd> ir para etapa · <kbd>Ctrl</kbd>+<kbd>S</kbd> salvar</p>
    </aside>
    <section class="wizard-conteudo">
      <div class="etapa" id="etapa"></div>
      <footer class="wizard-rodape">
        <button class="btn btn-grande" type="button" data-nav="anterior">← Anterior</button>
        <span class="status-salvo" role="status"></span>
        <button class="btn btn-primario btn-grande" type="button" data-nav="proxima">Próxima →</button>
      </footer>
    </section>
  </div>`;

  const host = qs(raiz, '#etapa');
  const stepper = qs(raiz, '.stepper');
  const status = qs(raiz, '.status-salvo');
  const btnAnterior = qs<HTMLButtonElement>(raiz, '[data-nav="anterior"]');
  const btnProxima = qs<HTMLButtonElement>(raiz, '[data-nav="proxima"]');

  const mostrarStatus = (texto: string, classe = '') => {
    status.textContent = texto;
    status.className = `status-salvo ${classe}`;
  };

  const salvar = async () => {
    mostrarStatus('Salvando…');
    try {
      await salvarVistoria(vistoria);
      const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      mostrarStatus(`✓ Salvo às ${hora}`, 'ok');
    } catch (erro) {
      console.error(erro);
      mostrarStatus('Erro ao salvar!', 'erro');
      const msg = (erro as Error)?.name === 'QuotaExceededError'
        ? 'Espaço de armazenamento esgotado. Exporte um backup e remova vistorias antigas.'
        : `Falha ao salvar: ${(erro as Error).message}`;
      toast(msg, 'erro', 8000);
    }
  };
  const autoSalvar = adiar(salvar, 700);

  const renderStepper = () => {
    const pend = validarVistoria(vistoria);
    qs(raiz, '.wizard-titulo').textContent = tituloVistoria(vistoria);
    stepper.innerHTML =
      ETAPAS.map((e) => {
        const ok = etapaCompleta(pend, e.numero);
        const atual = passo === e.numero;
        return `<li><button type="button" data-ir="${e.numero}" class="${atual ? 'atual' : ''} ${ok ? 'ok' : ''}" ${
          atual ? 'aria-current="step"' : ''
        }><span class="num">${ok && !atual ? '✓' : e.numero}</span><span class="rotulo">${esc(e.curto)}</span></button></li>`;
      }).join('') +
      `<li><button type="button" data-ir="revisao" class="${passo === 'revisao' ? 'atual' : ''}" ${
        passo === 'revisao' ? 'aria-current="step"' : ''
      }><span class="num">✔</span><span class="rotulo">Revisão</span></button></li>`;
  };

  const alterou = (imediato = false) => {
    mostrarStatus('Alterações não salvas…');
    autoSalvar();
    if (imediato) void autoSalvar.flush();
    atualizarCondicionais(host, vistoria);
    renderStepper();
  };

  const irPara = (novo: Passo) => {
    limparEtapa?.();
    limparEtapa = undefined;
    passo = novo;
    if (typeof novo === 'number' && vistoria.etapaAtual !== novo) {
      vistoria.etapaAtual = novo;
      autoSalvar();
    }
    void autoSalvar.flush();
    substituirCaminho(`/vistoria/${vistoria.id}/${novo}`);

    host.replaceChildren();
    limparEtapa = RENDER[novo]({ raiz: host, vistoria, contratadas, rts, perfil, alterou, irPara });
    atualizarCondicionais(host, vistoria);
    renderStepper();

    const i = PASSOS.indexOf(novo);
    btnAnterior.disabled = i === 0;
    btnProxima.hidden = novo === 'revisao';
    btnProxima.textContent = novo === 5 ? 'Revisar →' : 'Próxima →';
    window.scrollTo({ top: 0 });
    host.querySelector<HTMLElement>('.etapa-titulo')?.focus({ preventScroll: true });
  };

  const mover = (delta: number) => {
    const i = PASSOS.indexOf(passo) + delta;
    if (i >= 0 && i < PASSOS.length) irPara(PASSOS[i]!);
  };

  btnAnterior.addEventListener('click', () => mover(-1));
  btnProxima.addEventListener('click', () => mover(1));
  stepper.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ir]');
    if (b) irPara(lerPasso(b.dataset.ir) ?? 1);
  });

  const teclado = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      autoSalvar.cancelar();
      void salvar();
      return;
    }
    if (!e.altKey || e.ctrlKey || e.metaKey) return;
    // Com um diálogo aberto (ex.: cadastro de contratada), não troca de etapa por baixo dele.
    if (document.querySelector('dialog[open]')) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      mover(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      mover(-1);
    } else if (/^[1-6]$/.test(e.key)) {
      e.preventDefault();
      irPara(PASSOS[Number(e.key) - 1]!);
    }
  };
  // Tablet: ao trocar de app/bloquear a tela, salva imediatamente.
  const aoOcultar = () => {
    if (document.visibilityState === 'hidden') void autoSalvar.flush();
  };
  const antesDeSair = () => void autoSalvar.flush();

  document.addEventListener('keydown', teclado);
  document.addEventListener('visibilitychange', aoOcultar);
  window.addEventListener('pagehide', antesDeSair);

  irPara(passo);
  mostrarStatus(vistoria.status === 'concluida' ? 'Vistoria concluída' : '');

  return async () => {
    document.removeEventListener('keydown', teclado);
    document.removeEventListener('visibilitychange', aoOcultar);
    window.removeEventListener('pagehide', antesDeSair);
    limparEtapa?.();
    await autoSalvar.flush();
  };
}
