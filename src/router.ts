/** Roteador por hash (#/caminho) — funciona em hospedagem estática (GitHub Pages) e offline. */

export type Limpeza = () => void | Promise<void>;
export type Parametros = Record<string, string>;
export type Visao = (raiz: HTMLElement, params: Parametros) => Promise<Limpeza | void> | Limpeza | void;

interface Rota {
  padrao: RegExp;
  chaves: string[];
  visao: Visao;
}

const rotas: Rota[] = [];
let limpezaAtual: Limpeza | void;
let geracao = 0;
const ouvintes: ((caminho: string) => void)[] = [];

export function rota(caminho: string, visao: Visao): void {
  const chaves: string[] = [];
  const re = caminho.replace(/:(\w+)/g, (_, k: string) => {
    chaves.push(k);
    return '([^/]+)';
  });
  rotas.push({ padrao: new RegExp(`^${re}$`), chaves, visao });
}

export function caminhoAtual(): string {
  // Aceita sufixo de âncora/consulta: #/perfil#backup, #/relatorio/x?auto=1
  return (location.hash.replace(/^#/, '') || '/').split(/[?#]/)[0] || '/';
}

export function navegar(caminho: string): void {
  if (caminhoAtual() === caminho) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = caminho;
}

/** Atualiza a URL sem recarregar a visão (ex.: troca de etapa dentro do assistente). */
export function substituirCaminho(caminho: string): void {
  history.replaceState(history.state, '', `#${caminho}`);
  ouvintes.forEach((f) => f(caminho));
}

export function aoNavegar(fn: (caminho: string) => void): void {
  ouvintes.push(fn);
}

async function resolver(raiz: HTMLElement): Promise<void> {
  const minhaGeracao = ++geracao;
  if (limpezaAtual) {
    const limpar = limpezaAtual;
    limpezaAtual = undefined;
    try {
      await limpar();
    } catch (erro) {
      console.error(erro);
    }
  }
  if (minhaGeracao !== geracao) return;

  const caminho = caminhoAtual();
  for (const r of rotas) {
    const m = r.padrao.exec(caminho);
    if (!m) continue;
    const params: Parametros = {};
    r.chaves.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1]!)));
    raiz.replaceChildren();
    window.scrollTo(0, 0);
    ouvintes.forEach((f) => f(caminho));
    try {
      const limpeza = await r.visao(raiz, params);
      if (minhaGeracao !== geracao) {
        if (limpeza) await limpeza();
        return;
      }
      limpezaAtual = limpeza;
    } catch (erro) {
      console.error(erro);
      const msg = erro instanceof Error ? erro.message : String(erro);
      raiz.innerHTML = `<div class="pagina"><div class="aviso aviso-erro"><strong>Erro ao abrir a tela.</strong><br>${msg
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')}</div><p><a class="btn" href="#/">Voltar ao início</a></p></div>`;
    }
    return;
  }
  location.hash = '/';
}

export function iniciarRoteador(raiz: HTMLElement): void {
  window.addEventListener('hashchange', () => void resolver(raiz));
  void resolver(raiz);
}
