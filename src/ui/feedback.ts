import {
  ArrowLeft,
  ArrowRight,
  ArrowUpCircle,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Cloud,
  Compass,
  Copy,
  Delete,
  Disc,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Flame,
  Gauge,
  Globe,
  GraduationCap,
  Headphones,
  HeartPulse,
  Home,
  Layers,
  LogIn,
  LogOut,
  Moon,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Rocket,
  RotateCcw,
  RotateCw,
  Save,
  Share,
  Shield,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Square,
  Sun,
  Swords,
  Target,
  Trash2,
  Upload,
  UserPlus,
  Volume2,
  X,
  Zap,
  createIcons,
} from 'lucide';

const APP_ICONS = {
  ArrowLeft,
  ArrowRight,
  ArrowUpCircle,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Cloud,
  Compass,
  Copy,
  Delete,
  Disc,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Flame,
  Gauge,
  Globe,
  GraduationCap,
  Headphones,
  HeartPulse,
  Home,
  Layers,
  LogIn,
  LogOut,
  Moon,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Rocket,
  RotateCcw,
  RotateCw,
  Save,
  Share,
  Shield,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Square,
  Sun,
  Swords,
  Target,
  Trash2,
  Upload,
  UserPlus,
  Volume2,
  X,
  Zap,
};

export type ToastTone = 'default' | 'ok' | 'warn' | 'danger';

export function showToast(message: string, tone: ToastTone = 'default', durationMs = 2800): void {
  const region = document.getElementById('toast-region');
  if (!region) return;

  const toast = document.createElement('div');
  toast.className = `toast ${tone}`;
  toast.textContent = message;
  region.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-6px)';
    toast.style.transition = 'opacity 180ms ease-out, transform 180ms ease-out';
    setTimeout(() => toast.remove(), 200);
  }, durationMs);
}

/**
 * 渲染精選 Lucide 線性 SVG icon（18px, stroke-width 1.5，完整 tree-shaking）
 */
export function refreshIcons(_root: ParentNode = document): void {
  createIcons({
    icons: APP_ICONS,
    attrs: {
      class: 'icon',
      'stroke-width': '1.5',
      'aria-hidden': 'true',
    },
    nameAttr: 'data-lucide',
  });
}

type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';

type PascalToKebab<
  S extends string,
  IsFirst extends boolean = true,
  PrevDigit extends boolean = false,
> = S extends `${infer Head}${infer Tail}`
  ? Head extends Digit
    ? `${IsFirst extends true ? '' : PrevDigit extends true ? '' : '-'}${Head}${PascalToKebab<Tail, false, true>}`
    : Head extends Uppercase<Head>
      ? `${IsFirst extends true ? '' : '-'}${Lowercase<Head>}${PascalToKebab<Tail, false, false>}`
      : `${Head}${PascalToKebab<Tail, false, false>}`
  : '';

export type IconName = PascalToKebab<keyof typeof APP_ICONS>;

export function iconMarkup(name: IconName): string {
  return `<i data-lucide="${name}"></i>`;
}

/**
 * 原生 <dialog> 彈窗開啟與 Safari closedby="any" 降級支援（遵循 Modern Web Guidance）
 */
export function openModalDialog(
  title: string,
  bodyHtml: string,
  options?: {
    lightDismiss?: boolean;
    onMount?: (dialog: HTMLDialogElement) => void;
    onClose?: (returnValue: string) => void;
  },
): HTMLDialogElement {
  const dialog = document.createElement('dialog');
  dialog.className = 'poke-dialog';
  const titleId = `dlg-title-${Date.now().toString(36)}`;
  dialog.setAttribute('aria-labelledby', titleId);

  if (options?.lightDismiss !== false) {
    dialog.setAttribute('closedby', 'any');
  }

  dialog.innerHTML = `
    <div class="dialog-header">
      <h1 id="${titleId}" style="font-size: 1.25rem;">${escapeHtml(title)}</h1>
      <form method="dialog">
        <button type="submit" value="cancel" class="btn btn-ghost btn-sm" aria-label="關閉視窗">
          ${iconMarkup('x')}
        </button>
      </form>
    </div>
    <div class="dialog-body">${bodyHtml}</div>
  `;

  // Safari fallback for closedby="any"
  if (
    options?.lightDismiss !== false &&
    typeof HTMLDialogElement !== 'undefined' &&
    !('closedBy' in HTMLDialogElement.prototype)
  ) {
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e)) dialog.close('');
    });
  }

  dialog.addEventListener('close', () => {
    const val = dialog.returnValue;
    dialog.returnValue = '';
    options?.onClose?.(val);
    dialog.remove();
  });

  document.body.appendChild(dialog);
  refreshIcons(dialog);
  options?.onMount?.(dialog);
  dialog.showModal();
  return dialog;
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
