import type { Fluxograma } from '../../types';
import { qs } from '../../lib/dom';

/** Área lógica fixa: os traços são guardados nestas coordenadas, independente do tamanho da tela. */
const LARGURA = 1200;
const ALTURA = 800;
const FUNDO = '#ffffff';

interface Traco {
  cor: string;
  espessura: number;
  borracha: boolean;
  /** Lista achatada [x0, y0, x1, y1, …] em coordenadas lógicas. */
  pontos: number[];
}

interface DadosFluxograma {
  versao: 1;
  largura: number;
  altura: number;
  tracos: Traco[];
}

const CORES: { valor: string; nome: string }[] = [
  { valor: '#1a1a1a', nome: 'Preto' },
  { valor: '#0b5394', nome: 'Azul (água)' },
  { valor: '#8a5a00', nome: 'Marrom (esgoto)' },
  { valor: '#c62828', nome: 'Vermelho' },
  { valor: '#2e7d32', nome: 'Verde' },
];
const ESPESSURAS: { valor: number; nome: string }[] = [
  { valor: 3, nome: 'Fina' },
  { valor: 6, nome: 'Média' },
  { valor: 12, nome: 'Grossa' },
];

function lerDados(json: string | null): Traco[] {
  if (!json) return [];
  try {
    const d = JSON.parse(json) as DadosFluxograma;
    if (!Array.isArray(d.tracos)) return [];
    // Reescala se um dia a área lógica mudar.
    const sx = LARGURA / (d.largura || LARGURA);
    const sy = ALTURA / (d.altura || ALTURA);
    if (sx === 1 && sy === 1) return d.tracos;
    return d.tracos.map((t) => ({ ...t, pontos: t.pontos.map((v, i) => v * (i % 2 ? sy : sx)) }));
  } catch {
    return [];
  }
}

function desenharTraco(ctx: CanvasRenderingContext2D, t: Traco): void {
  const p = t.pontos;
  if (p.length < 2) return;
  ctx.strokeStyle = t.borracha ? FUNDO : t.cor;
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = t.borracha ? t.espessura * 4 : t.espessura;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (p.length === 2) {
    ctx.beginPath();
    ctx.arc(p[0]!, p[1]!, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(p[0]!, p[1]!);
  for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i]!, p[i + 1]!);
  ctx.stroke();
}

/**
 * Desenho livre com Pointer Events (dedo, caneta ou mouse).
 * Salva os traços (strokesJson, editáveis depois) e um PNG pronto para o relatório.
 */
export class CanvasFluxograma {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly area: HTMLElement;
  private readonly observador: ResizeObserver;
  private tracos: Traco[];
  private desfeitos: Traco[] = [];
  private atual: Traco | null = null;
  private ponteiro: number | null = null;
  private cor = CORES[0]!.valor;
  private espessura = ESPESSURAS[1]!.valor;
  private borracha = false;
  private escala = 1;

  constructor(
    private readonly host: HTMLElement,
    dados: Fluxograma,
    private readonly aoAlterar: (f: Fluxograma) => void,
  ) {
    this.tracos = lerDados(dados.strokesJson);
    host.innerHTML = `
      <div class="fluxo-barra" role="toolbar" aria-label="Ferramentas de desenho">
        <div class="fluxo-grupo">
          <button type="button" class="btn btn-pequeno" data-ferramenta="caneta" aria-pressed="true">✏️ Caneta</button>
          <button type="button" class="btn btn-pequeno" data-ferramenta="borracha" aria-pressed="false">🧽 Borracha</button>
        </div>
        <div class="fluxo-grupo" aria-label="Cor">
          ${CORES.map(
            (c, i) =>
              `<button type="button" class="cor" data-cor="${c.valor}" style="--cor:${c.valor}" title="${c.nome}" aria-label="${c.nome}" aria-pressed="${i === 0}"></button>`,
          ).join('')}
        </div>
        <div class="fluxo-grupo" aria-label="Espessura">
          ${ESPESSURAS.map(
            (e) =>
              `<button type="button" class="btn btn-pequeno" data-espessura="${e.valor}" aria-pressed="${e.valor === this.espessura}">${e.nome}</button>`,
          ).join('')}
        </div>
        <div class="fluxo-grupo">
          <button type="button" class="btn btn-pequeno" data-acao="desfazer" title="Desfazer (Ctrl+Z)">↶ Desfazer</button>
          <button type="button" class="btn btn-pequeno" data-acao="refazer" title="Refazer (Ctrl+Y)">↷ Refazer</button>
          <button type="button" class="btn btn-pequeno btn-texto-perigo" data-acao="limpar">Limpar</button>
        </div>
      </div>
      <div class="fluxo-area" tabindex="0" aria-label="Área de desenho do fluxograma">
        <canvas class="fluxo-canvas"></canvas>
      </div>`;

    this.area = qs(host, '.fluxo-area');
    this.canvas = qs<HTMLCanvasElement>(host, 'canvas');
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D indisponível neste navegador.');
    this.ctx = ctx;

    this.canvas.addEventListener('pointerdown', this.aoPressionar);
    this.canvas.addEventListener('pointermove', this.aoMover);
    this.canvas.addEventListener('pointerup', this.aoSoltar);
    this.canvas.addEventListener('pointercancel', this.aoSoltar);
    host.addEventListener('click', this.aoClicarBarra);
    this.area.addEventListener('keydown', this.aoTeclar);

    this.observador = new ResizeObserver(() => this.redimensionar());
    this.observador.observe(this.area);
    this.redimensionar();
    this.atualizarBotoes();
  }

  destruir(): void {
    this.observador.disconnect();
    this.canvas.removeEventListener('pointerdown', this.aoPressionar);
    this.canvas.removeEventListener('pointermove', this.aoMover);
    this.canvas.removeEventListener('pointerup', this.aoSoltar);
    this.canvas.removeEventListener('pointercancel', this.aoSoltar);
    this.host.removeEventListener('click', this.aoClicarBarra);
    this.area.removeEventListener('keydown', this.aoTeclar);
  }

  // -------------------------------------------------------------------------

  private redimensionar(): void {
    const larguraCss = this.area.clientWidth;
    if (larguraCss === 0) return;
    const alturaCss = (larguraCss * ALTURA) / LARGURA;
    const dpr = window.devicePixelRatio || 1;
    this.canvas.style.height = `${alturaCss}px`;
    this.canvas.width = Math.round(larguraCss * dpr);
    this.canvas.height = Math.round(alturaCss * dpr);
    this.escala = this.canvas.width / LARGURA;
    this.redesenhar();
  }

  private redesenhar(): void {
    const { ctx } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = FUNDO;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.escala, 0, 0, this.escala, 0, 0);
    for (const t of this.tracos) desenharTraco(ctx, t);
    if (this.atual) desenharTraco(ctx, this.atual);
  }

  private pontoLogico(e: PointerEvent): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * LARGURA;
    const y = ((e.clientY - r.top) / r.height) * ALTURA;
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
  }

  private readonly aoPressionar = (e: PointerEvent): void => {
    if (this.ponteiro !== null) return; // ignora segundo dedo / palma
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    this.canvas.setPointerCapture(e.pointerId);
    this.ponteiro = e.pointerId;
    this.atual = {
      cor: this.cor,
      espessura: this.espessura,
      borracha: this.borracha,
      pontos: this.pontoLogico(e),
    };
    this.redesenhar();
  };

  private readonly aoMover = (e: PointerEvent): void => {
    if (e.pointerId !== this.ponteiro || !this.atual) return;
    const eventos = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
    const p = this.atual.pontos;
    const { ctx } = this;
    for (const ev of eventos.length ? eventos : [e]) {
      const [x, y] = this.pontoLogico(ev);
      const x0 = p[p.length - 2]!;
      const y0 = p[p.length - 1]!;
      if (x === x0 && y === y0) continue;
      p.push(x, y);
      // Desenho incremental do novo segmento (evita redesenhar tudo a cada movimento).
      ctx.strokeStyle = this.atual.borracha ? FUNDO : this.atual.cor;
      ctx.lineWidth = this.atual.borracha ? this.atual.espessura * 4 : this.atual.espessura;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  };

  private readonly aoSoltar = (e: PointerEvent): void => {
    if (e.pointerId !== this.ponteiro) return;
    this.ponteiro = null;
    if (this.atual) {
      this.tracos.push(this.atual);
      this.atual = null;
      this.desfeitos = [];
      this.redesenhar();
      this.emitir();
      this.atualizarBotoes();
    }
  };

  private readonly aoTeclar = (e: KeyboardEvent): void => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) {
      e.preventDefault();
      this.desfazer();
    } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
      e.preventDefault();
      this.refazer();
    }
  };

  private readonly aoClicarBarra = (e: MouseEvent): void => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b || !this.host.contains(b)) return;
    const d = b.dataset;
    if (d.ferramenta) this.borracha = d.ferramenta === 'borracha';
    else if (d.cor) {
      this.cor = d.cor;
      this.borracha = false;
    } else if (d.espessura) this.espessura = Number(d.espessura);
    else if (d.acao === 'desfazer') this.desfazer();
    else if (d.acao === 'refazer') this.refazer();
    else if (d.acao === 'limpar') {
      if (this.tracos.length && confirm('Apagar todo o fluxograma?')) {
        this.desfeitos = [...this.tracos].reverse();
        this.tracos = [];
        this.redesenhar();
        this.emitir();
      }
    }
    this.atualizarBotoes();
  };

  private desfazer(): void {
    const t = this.tracos.pop();
    if (!t) return;
    this.desfeitos.push(t);
    this.redesenhar();
    this.emitir();
    this.atualizarBotoes();
  }

  private refazer(): void {
    const t = this.desfeitos.pop();
    if (!t) return;
    this.tracos.push(t);
    this.redesenhar();
    this.emitir();
    this.atualizarBotoes();
  }

  private atualizarBotoes(): void {
    const h = this.host;
    h.querySelectorAll<HTMLElement>('[data-ferramenta]').forEach((b) =>
      b.setAttribute('aria-pressed', String((b.dataset.ferramenta === 'borracha') === this.borracha)),
    );
    h.querySelectorAll<HTMLElement>('[data-cor]').forEach((b) =>
      b.setAttribute('aria-pressed', String(!this.borracha && b.dataset.cor === this.cor)),
    );
    h.querySelectorAll<HTMLElement>('[data-espessura]').forEach((b) =>
      b.setAttribute('aria-pressed', String(Number(b.dataset.espessura) === this.espessura)),
    );
    qs<HTMLButtonElement>(h, '[data-acao="desfazer"]').disabled = this.tracos.length === 0;
    qs<HTMLButtonElement>(h, '[data-acao="refazer"]').disabled = this.desfeitos.length === 0;
    this.area.classList.toggle('modo-borracha', this.borracha);
  }

  /** Gera PNG em resolução fixa (independe da tela) + JSON dos traços. */
  private emitir(): void {
    if (this.tracos.length === 0) {
      this.aoAlterar({ pngDataUrl: null, strokesJson: null });
      return;
    }
    const off = document.createElement('canvas');
    off.width = LARGURA;
    off.height = ALTURA;
    const octx = off.getContext('2d')!;
    octx.fillStyle = FUNDO;
    octx.fillRect(0, 0, LARGURA, ALTURA);
    for (const t of this.tracos) desenharTraco(octx, t);
    const dados: DadosFluxograma = { versao: 1, largura: LARGURA, altura: ALTURA, tracos: this.tracos };
    this.aoAlterar({ pngDataUrl: off.toDataURL('image/png'), strokesJson: JSON.stringify(dados) });
  }
}
