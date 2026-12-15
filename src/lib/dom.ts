const MAPA_ESCAPE: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escapa texto para interpolar com segurança em templates HTML. */
export function esc(valor: unknown): string {
  if (valor === null || valor === undefined) return '';
  return String(valor).replace(/[&<>"']/g, (c) => MAPA_ESCAPE[c] ?? c);
}

export function qs<T extends Element = HTMLElement>(raiz: ParentNode, seletor: string): T {
  const el = raiz.querySelector<T>(seletor);
  if (!el) throw new Error(`Elemento não encontrado: ${seletor}`);
  return el;
}

export function qsa<T extends Element = HTMLElement>(raiz: ParentNode, seletor: string): T[] {
  return Array.from(raiz.querySelectorAll<T>(seletor));
}

export type TipoToast = 'info' | 'sucesso' | 'erro';

export function toast(mensagem: string, tipo: TipoToast = 'info', duracaoMs = 4000): void {
  let host = document.getElementById('toasts');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toasts';
    document.body.append(host);
  }
  host.setAttribute('aria-live', 'polite');
  const el = document.createElement('div');
  el.className = `toast toast-${tipo}`;
  el.setAttribute('role', tipo === 'erro' ? 'alert' : 'status');
  el.textContent = mensagem;
  host.append(el);
  setTimeout(() => {
    el.classList.add('saindo');
    setTimeout(() => el.remove(), 300);
  }, duracaoMs);
}

export function baixarArquivo(conteudo: Blob, nomeArquivo: string): void {
  const url = URL.createObjectURL(conteudo);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export interface Adiado {
  (): void;
  /** Executa imediatamente se houver chamada pendente. */
  flush(): Promise<void>;
  cancelar(): void;
  readonly pendente: boolean;
}

/** Debounce para operações assíncronas (ex.: auto-salvamento). */
export function adiar(fn: () => Promise<void>, ms: number): Adiado {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pendente = false;
  const d = (() => {
    pendente = true;
    clearTimeout(timer);
    timer = setTimeout(() => void d.flush(), ms);
  }) as Adiado;
  d.flush = async () => {
    clearTimeout(timer);
    if (!pendente) return;
    pendente = false;
    await fn();
  };
  d.cancelar = () => {
    clearTimeout(timer);
    pendente = false;
  };
  Object.defineProperty(d, 'pendente', { get: () => pendente });
  return d;
}
