import { menuData } from 'virtual:menu-data';
import styles from './softwarity-projects.css?inline';

declare const __VERSION__: string;

interface MenuItem {
  type: 'link' | 'separator';
  text?: string;
  url?: string;
}

interface SubSection {
  title: string;
  items: MenuItem[];
}

interface Section {
  type?: 'separator';
  title?: string;
  items?: MenuItem[];
  subSections?: SubSection[];
}

interface MenuData {
  title: string;
  sections: Section[];
}

/** The side a submenu opens to. */
type Side = 'left' | 'right';

/**
 * What opened a submenu. Only one opened by hovering closes when the mouse
 * leaves it: one opened by a click, a tap or the keyboard stays open.
 */
type OpenedBy = 'hover' | 'click' | 'key';

/**
 * The icons, drawn inline: Material Symbols Outlined, weight 400, 24 px grid
 * (fonts.gstatic.com/s/i/short-term/release/materialsymbolsoutlined/<name>/).
 *
 * No icon font. The menu used to add a Google Fonts stylesheet to the page
 * for these five icons: the whole variable font, 4 MB - and, being the same
 * family as the page's own Material Symbols, it replaced that one everywhere
 * on the page. Five paths weigh less than the request for the stylesheet.
 */
const ICONS = {
  // The menu button's indicator.
  expand_more: 'M480-345 240-585l56-56 184 184 184-184 56 56-240 240Z',
  // A submenu; turned over when the submenu opens to the left.
  chevron_right: 'M504-480 320-664l56-56 240 240-240 240-56-56 184-184Z',
  // A link that opens another site.
  open_in_new:
    'M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h280v80H200v560h560v-280h80v280q0 33-23.5 56.5T760-120H200Zm188-212-56-56 372-372H560v-80h280v280h-80v-144L388-332Z',
  // The sponsor link, filled.
  favorite:
    'm480-120-58-52q-101-91-167-157T150-447.5Q111-500 95.5-544T80-634q0-94 63-157t157-63q52 0 99 22t81 62q34-40 81-62t99-22q94 0 157 63t63 157q0 46-15.5 90T810-447.5Q771-395 705-329T538-172l-58 52Z',
} as const;

function icon(name: keyof typeof ICONS, extra = ''): string {
  return `<svg class="icon${extra ? ` ${extra}` : ''}" viewBox="0 -960 960 960" aria-hidden="true" focusable="false"><path d="${ICONS[name]}"/></svg>`;
}

const SPONSOR_URL = 'https://github.com/sponsors/softwarity';

/** The room, in px, a panel keeps between itself and the edges of the viewport. */
const EDGE = 8;

/**
 * Where a submenu's top sits, from the top of its trigger: its border and
 * padding above, so that its first item lines up with the trigger.
 */
const SUBMENU_TOP = -4;

/** The width assumed for a submenu not measured yet: its CSS min-width. */
const SUBMENU_MIN_WIDTH = 182;

function escapeHtml(text = ''): string {
  return text.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

/** The viewport the page scrolls in, less its scrollbars. */
function viewport(): { width: number; height: number } {
  const root = document.documentElement;
  return {
    width: root.clientWidth || window.innerWidth,
    height: root.clientHeight || window.innerHeight,
  };
}

/**
 * Where a box of the given width goes beside an anchor spanning
 * [left, right]: on the preferred side if it fits there, else on the other
 * side if it fits there, else on the side with more room. Then moved, if it
 * still sticks out, so that it stays inside the viewport.
 */
function beside(left: number, right: number, width: number, viewportWidth: number, prefer: Side): { side: Side; x: number } {
  const room: Record<Side, number> = { left: left - EDGE, right: viewportWidth - EDGE - right };
  const other: Side = prefer === 'right' ? 'left' : 'right';
  const side: Side = width <= room[prefer] ? prefer
    : width <= room[other] ? other
    : room.right >= room.left ? 'right' : 'left';
  const x = side === 'right' ? right : left - width;
  return { side, x: clamp(x, EDGE, viewportWidth - EDGE - width) };
}

/**
 * An element's box as laid out: its bounding box, less the slide of the
 * panels around it while they open or close.
 */
function layoutRect(el: Element): { left: number; right: number; top: number } {
  const rect = el.getBoundingClientRect();
  let dx = 0;
  let dy = 0;
  for (let panel = el.parentElement?.closest('[role="menu"]'); panel; panel = panel.parentElement?.closest('[role="menu"]')) {
    const [x, y] = getComputedStyle(panel).translate.split(' ');
    dx += parseFloat(x) || 0;
    dy += parseFloat(y) || 0;
  }
  return { left: rect.left - dx, right: rect.right - dx, top: rect.top - dy };
}

export class SoftwarityProjects extends HTMLElement {
  private shadow: ShadowRoot;
  private data: MenuData;
  private isOpen = false;
  private submenuCount = 0;
  /** Set from the press of a pointer until its click: the focus it gives opens nothing. */
  private pointerPress = false;
  private pointerType = '';
  /** Set while the component moves the focus itself: that focus opens nothing. */
  private quietFocus = false;
  private frame = 0;

  static get version(): string {
    return __VERSION__;
  }

  constructor() {
    super();
    this.shadow = this.attachShadow({ mode: 'open' });
    this.data = menuData as MenuData;
    this.shadow.addEventListener('pointerdown', this.onPointerDown as EventListener, true);
    this.shadow.addEventListener('click', this.onClick as EventListener);
    this.shadow.addEventListener('keydown', this.onKeyDown as EventListener);
    this.shadow.addEventListener('keyup', this.onKeyUp as EventListener);
    this.shadow.addEventListener('focusin', this.onFocusIn as EventListener);
    this.shadow.addEventListener('focusout', this.onFocusOut as EventListener);
  }

  connectedCallback(): void {
    this.render();
  }

  disconnectedCallback(): void {
    this.closeMenu();
  }

  private get button(): HTMLButtonElement {
    return this.shadow.querySelector('.menu-button') as HTMLButtonElement;
  }

  private get dropdown(): HTMLElement {
    return this.shadow.querySelector('.menu-dropdown') as HTMLElement;
  }

  // Opening and closing

  private openMenu(): void {
    if (this.isOpen) return;
    this.isOpen = true;
    this.button.classList.add('open');
    this.button.setAttribute('aria-expanded', 'true');
    this.dropdown.classList.add('open');
    this.placeDropdown();
    document.addEventListener('pointerdown', this.onOutside, true);
    document.addEventListener('click', this.onOutside, true);
    window.addEventListener('resize', this.onResize);
  }

  private closeMenu(focusButton = false): void {
    if (!this.isOpen) return;
    // The focus must not stay in what is about to be hidden.
    if (focusButton || this.dropdown.contains(this.shadow.activeElement)) {
      this.button.focus({ preventScroll: true });
    }
    this.isOpen = false;
    this.closeSubmenus(this.dropdown);
    this.button.classList.remove('open');
    this.button.setAttribute('aria-expanded', 'false');
    this.dropdown.classList.remove('open');
    document.removeEventListener('pointerdown', this.onOutside, true);
    document.removeEventListener('click', this.onOutside, true);
    window.removeEventListener('resize', this.onResize);
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private openSubmenu(submenu: HTMLElement, by: OpenedBy): void {
    this.closeSubmenus(submenu.parentElement as HTMLElement, submenu);
    if (submenu.dataset.open) {
      // A click or the keyboard keeps open what hovering opened.
      if (by !== 'hover') submenu.dataset.open = by;
      return;
    }
    submenu.dataset.open = by;
    this.triggerOf(submenu).setAttribute('aria-expanded', 'true');
    this.contentOf(submenu).classList.add('open');
    this.placeSubmenu(submenu);
  }

  private closeSubmenu(submenu: HTMLElement): void {
    if (!submenu.dataset.open) return;
    const content = this.contentOf(submenu);
    this.closeSubmenus(content);
    if (content.contains(this.shadow.activeElement)) {
      this.focusQuietly(this.triggerOf(submenu));
    }
    delete submenu.dataset.open;
    this.triggerOf(submenu).setAttribute('aria-expanded', 'false');
    content.classList.remove('open');
  }

  /** Closes the open submenus of a panel, but the one given. */
  private closeSubmenus(panel: Element, except?: Element): void {
    for (const submenu of panel.querySelectorAll<HTMLElement>(':scope > .menu-submenu[data-open]')) {
      if (submenu !== except) this.closeSubmenu(submenu);
    }
  }

  // Placement

  /**
   * Aligns the dropdown with the button, toward the side of the window with
   * more room if it fits there, else the other way; failing both, it is
   * moved inside the viewport.
   */
  private placeDropdown(): void {
    const dropdown = this.dropdown;
    const view = viewport();
    dropdown.style.maxWidth = `${view.width - 2 * EDGE}px`;
    const anchor = (this.shadow.querySelector('.menu-container') as HTMLElement).getBoundingClientRect();
    const { width } = dropdown.getBoundingClientRect();
    const start = anchor.left;
    const end = anchor.right - width;
    const fits = (x: number) => x >= 0 && x + width <= view.width;
    const [first, second] = anchor.left + anchor.width / 2 > view.width / 2 ? [end, start] : [start, end];
    const x = fits(first) ? first : fits(second) ? second : clamp(end, EDGE, view.width - EDGE - width);
    dropdown.style.left = `${x - anchor.left}px`;
    this.pointChevrons(dropdown);
  }

  /**
   * Opens a submenu to the side it fits on, measured now: the same way as
   * its parent if it fits, else the other way; and moves it up if it would
   * run past the bottom of the viewport.
   */
  private placeSubmenu(submenu: HTMLElement): void {
    const content = this.contentOf(submenu);
    const view = viewport();
    content.style.maxWidth = `${view.width - 2 * EDGE}px`;
    const anchor = layoutRect(submenu);
    const { width, height } = content.getBoundingClientRect();
    submenu.dataset.width = String(width);
    const { side, x } = beside(anchor.left, anchor.right, width, view.width, this.preferredSide(submenu));
    submenu.dataset.side = side;
    let y = anchor.top + SUBMENU_TOP;
    if (y + height > view.height - EDGE) {
      y = Math.max(Math.min(y, EDGE), view.height - EDGE - height);
    }
    content.style.left = `${x - anchor.left}px`;
    content.style.top = `${y - anchor.top}px`;
    this.pointChevrons(content);
  }

  /**
   * Points the chevrons of a panel's closed submenus to the side each would
   * open to, by its width last time or the least it can be.
   */
  private pointChevrons(panel: Element): void {
    const view = viewport();
    const closed = [...panel.querySelectorAll<HTMLElement>(':scope > .menu-submenu:not([data-open])')];
    // All read before any is written: one layout, not one per submenu.
    const sides = closed.map(submenu => {
      const anchor = layoutRect(submenu);
      const width = Number(submenu.dataset.width) || SUBMENU_MIN_WIDTH;
      return beside(anchor.left, anchor.right, width, view.width, this.preferredSide(submenu)).side;
    });
    closed.forEach((submenu, i) => {
      submenu.dataset.side = sides[i];
    });
  }

  /**
   * A submenu opens to the right; a nested one, the same way as its parent,
   * so as not to cover the menu it comes from.
   */
  private preferredSide(submenu: Element): Side {
    const parent = submenu.parentElement?.closest<HTMLElement>('.menu-submenu');
    return parent?.dataset.side === 'left' ? 'left' : 'right';
  }

  private placeAll(): void {
    if (!this.isOpen) return;
    this.placeDropdown();
    // In document order: each submenu after the one it is in.
    for (const submenu of this.shadow.querySelectorAll<HTMLElement>('.menu-submenu[data-open]')) {
      this.placeSubmenu(submenu);
    }
  }

  // Structure

  private triggerOf(submenu: Element): HTMLElement {
    return submenu.firstElementChild as HTMLElement;
  }

  private contentOf(submenu: Element): HTMLElement {
    return submenu.lastElementChild as HTMLElement;
  }

  /** The items of a panel, in order: its links and the triggers of its submenus. */
  private itemsOf(panel: Element): HTMLElement[] {
    return [...panel.querySelectorAll<HTMLElement>(':scope > [role="menuitem"], :scope > .menu-submenu > [role="menuitem"]')];
  }

  /** Opens a submenu and moves the focus to its first item. */
  private enter(submenu: HTMLElement): void {
    this.openSubmenu(submenu, 'key');
    this.itemsOf(this.contentOf(submenu))[0]?.focus();
  }

  private focusQuietly(el: HTMLElement): void {
    this.quietFocus = true;
    try {
      el.focus({ preventScroll: true });
    } finally {
      this.quietFocus = false;
    }
  }

  // Events

  private onPointerDown = (event: PointerEvent): void => {
    this.pointerPress = true;
    this.pointerType = event.pointerType;
  };

  private onPointerEnter = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse') {
      this.openSubmenu(event.currentTarget as HTMLElement, 'hover');
    }
  };

  private onPointerLeave = (event: PointerEvent): void => {
    const submenu = event.currentTarget as HTMLElement;
    if (event.pointerType === 'mouse' && submenu.dataset.open === 'hover') {
      this.closeSubmenu(submenu);
    }
  };

  private onClick = (event: MouseEvent): void => {
    const target = event.target as Element;
    const byMouse = this.pointerPress && this.pointerType === 'mouse';
    this.pointerPress = false;

    if (target.closest('.menu-button')) {
      if (this.isOpen) this.closeMenu();
      else this.openMenu();
      return;
    }

    const trigger = target.closest('.menu-submenu-trigger');
    if (trigger) {
      const submenu = trigger.parentElement as HTMLElement;
      if (!submenu.dataset.open) this.openSubmenu(submenu, 'click');
      // The mouse opened it on its way in: the click keeps it open.
      else if (submenu.dataset.open === 'hover' && byMouse) submenu.dataset.open = 'click';
      else this.closeSubmenu(submenu);
      return;
    }

    // A link followed closes the menu; one opened aside, with a modifier, does not.
    if (target.closest('a[role="menuitem"]') && !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) {
      this.closeMenu();
    }
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    this.pointerPress = false;
    const target = event.target as HTMLElement;
    const handled = target === this.button ? this.onButtonKey(event.key) : this.onMenuKey(event.key, target);
    if (handled) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  /** The keyboard works the buttons on keydown: no click must follow on keyup. */
  private onKeyUp = (event: KeyboardEvent): void => {
    if (event.key === ' ' && (event.target as Element).matches('.menu-button, .menu-submenu-trigger')) {
      event.preventDefault();
    }
  };

  private onButtonKey(key: string): boolean {
    const items = this.itemsOf(this.dropdown);
    switch (key) {
      case 'Enter':
      case ' ':
        if (this.isOpen) {
          this.closeMenu();
          return true;
        }
        this.openMenu();
        items[0]?.focus();
        return true;
      case 'ArrowDown':
        this.openMenu();
        items[0]?.focus();
        return true;
      case 'ArrowUp':
        this.openMenu();
        items[items.length - 1]?.focus();
        return true;
      case 'Escape':
        if (!this.isOpen) return false;
        this.closeMenu(true);
        return true;
      default:
        return false;
    }
  }

  private onMenuKey(key: string, target: HTMLElement): boolean {
    const panel = target.closest<HTMLElement>('[role="menu"]');
    if (!this.isOpen || !panel) return false;
    const items = this.itemsOf(panel);
    const index = items.indexOf(target);
    const last = items.length - 1;
    const submenu = target.classList.contains('menu-submenu-trigger') ? target.parentElement as HTMLElement : null;

    switch (key) {
      case 'ArrowDown':
        items[index < last ? index + 1 : 0]?.focus();
        return true;
      case 'ArrowUp':
        items[index > 0 ? index - 1 : last]?.focus();
        return true;
      case 'Home':
        items[0]?.focus();
        return true;
      case 'End':
        items[last]?.focus();
        return true;
      case 'Escape':
        this.escape();
        return true;
      case 'Enter':
      case ' ':
        if (submenu) {
          this.enter(submenu);
          return true;
        }
        // A link follows itself on Enter; as a menu item, on Space too.
        if (key === ' ' && target.matches('a')) {
          target.click();
          return true;
        }
        return false;
      case 'ArrowRight':
      case 'ArrowLeft': {
        const toward: Side = key === 'ArrowRight' ? 'right' : 'left';
        if (submenu && submenu.dataset.side === toward) {
          this.enter(submenu);
          return true;
        }
        // Back toward the menu it came from: closes the submenu the focus is in.
        const holder = panel.parentElement?.closest<HTMLElement>('.menu-submenu');
        if (holder && holder.dataset.side !== toward) {
          this.closeSubmenu(holder);
          return true;
        }
        return false;
      }
      default:
        return false;
    }
  }

  /** Closes the innermost open level and gives the focus back to what opened it. */
  private escape(): void {
    const open = this.shadow.querySelectorAll<HTMLElement>('.menu-submenu[data-open]');
    const innermost = open[open.length - 1];
    if (innermost) {
      this.closeSubmenu(innermost);
      this.focusQuietly(this.triggerOf(innermost));
    } else {
      this.closeMenu(true);
    }
  }

  private onFocusIn = (event: FocusEvent): void => {
    const item = event.target as HTMLElement;
    if (item.getAttribute('role') !== 'menuitem') return;
    const submenu = item.classList.contains('menu-submenu-trigger') ? item.parentElement as HTMLElement : null;
    // The focused item is the current one of its level: the other submenus there close.
    this.closeSubmenus(item.closest('[role="menu"]') as HTMLElement, submenu ?? undefined);
    if (submenu && !this.pointerPress && !this.quietFocus) {
      this.openSubmenu(submenu, 'key');
    }
  };

  private onFocusOut = (event: FocusEvent): void => {
    const next = event.relatedTarget as Node | null;
    // No next element: the window lost the focus, and the menu stays as it is.
    if (this.isOpen && next && !this.shadow.contains(next) && !this.contains(next)) {
      this.closeMenu();
    }
  };

  private onOutside = (event: Event): void => {
    if (!event.composedPath().includes(this)) this.closeMenu();
  };

  private onResize = (): void => {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.placeAll();
    });
  };

  // Rendering

  private renderItem(item: MenuItem): string {
    if (item.type === 'separator') {
      return '<div class="menu-separator" role="separator"></div>';
    }
    return `
      <a class="menu-item" role="menuitem" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">
        ${icon('open_in_new')}
        <span class="menu-item-text">${escapeHtml(item.text)}</span>
      </a>
    `;
  }

  private renderSubmenu(title: string, content: string): string {
    const id = `submenu-${++this.submenuCount}`;
    return `
      <div class="menu-submenu" role="none">
        <button class="menu-submenu-trigger" type="button" role="menuitem" aria-haspopup="menu" aria-expanded="false" aria-controls="${id}">
          <span class="menu-item-text">${escapeHtml(title)}</span>
          ${icon('chevron_right', 'chevron')}
        </button>
        <div class="menu-submenu-content" id="${id}" role="menu" aria-label="${escapeHtml(title)}" tabindex="-1">
          ${content}
        </div>
      </div>
    `;
  }

  private renderSection(section: Section): string {
    if (section.type === 'separator') {
      return '<div class="menu-separator" role="separator"></div>';
    }
    const items = section.items ?? [];
    const subSections = section.subSections ?? [];
    if (items.length === 0 && subSections.length === 0) {
      return '';
    }
    const content = items.map(item => this.renderItem(item)).join('') +
      subSections.map(sub => this.renderSubmenu(sub.title, sub.items.map(item => this.renderItem(item)).join(''))).join('');
    return this.renderSubmenu(section.title ?? '', content);
  }

  private renderSponsor(): string {
    return `
      <div class="menu-separator" role="separator"></div>
      <a class="menu-sponsor" role="menuitem" href="${SPONSOR_URL}" target="_blank" rel="noopener noreferrer">
        ${icon('favorite')}
        <span class="menu-item-text">Sponsor</span>
      </a>
    `;
  }

  private render(): void {
    this.submenuCount = 0;
    const title = escapeHtml(this.data.title);
    this.shadow.innerHTML = `
      <style>${styles}</style>
      <div class="menu-container">
        <button class="menu-button" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="menu">
          <span>${title}</span>
          ${icon('expand_more')}
        </button>
        <div class="menu-dropdown" id="menu" role="menu" aria-label="${title}" tabindex="-1">
          ${this.data.sections.map(section => this.renderSection(section)).join('')}
          ${this.renderSponsor()}
        </div>
      </div>
    `;
    for (const submenu of this.shadow.querySelectorAll<HTMLElement>('.menu-submenu')) {
      submenu.addEventListener('pointerenter', this.onPointerEnter);
      submenu.addEventListener('pointerleave', this.onPointerLeave);
    }
  }
}

customElements.define('softwarity-projects', SoftwarityProjects);
