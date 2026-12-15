import { expect, fixture, html } from '@open-wc/testing';
import { setViewport } from '@web/test-runner-commands';
import '../src/softwarity-projects.ts';

/*
 * The test menu (web-test-runner.config.js): "Section 1" with two links,
 * a separator, "Section 2" with the nested "SubSection 1", then Sponsor.
 */

const frame = () => new Promise(resolve => requestAnimationFrame(() => resolve()));

/** Waits for the panels to end their slide: their boxes are then where they stay. */
async function settle(el) {
  await frame();
  await Promise.all(el.shadowRoot.getAnimations().map(a => a.finished.catch(() => {})));
  await frame();
}

function pageScrollsSideways() {
  const root = document.documentElement;
  return root.scrollWidth > root.clientWidth;
}

function expectInsideViewport(node, name) {
  const rect = node.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const style = getComputedStyle(node);
  expect(style.visibility === 'visible' && style.opacity === '1', `${name} is shown`).to.be.true;
  expect(rect.width, `${name} is displayed`).to.be.greaterThan(0);
  expect(rect.left, `${name}: left edge`).to.be.at.least(0);
  expect(rect.right, `${name}: right edge`).to.be.at.most(width);
}

function parts(el) {
  const root = el.shadowRoot;
  const [section1, section2] = root.querySelectorAll('.menu-dropdown > .menu-submenu');
  const nested = section2.querySelector('.menu-submenu');
  return {
    button: root.querySelector('.menu-button'),
    dropdown: root.querySelector('.menu-dropdown'),
    section1,
    section2,
    nested,
    content: submenu => submenu.querySelector(':scope > .menu-submenu-content'),
    trigger: submenu => submenu.querySelector(':scope > .menu-submenu-trigger'),
  };
}

/** Opens the menu, Section 2 and its nested submenu, as clicks would. */
async function openAll(el) {
  const p = parts(el);
  p.button.click();
  p.trigger(p.section2).click();
  p.trigger(p.nested).click();
  await settle(el);
  return p;
}

const atRight = () => fixture(html`<softwarity-projects style="position: absolute; top: 8px; right: 0"></softwarity-projects>`);
const atLeft = () => fixture(html`<softwarity-projects style="position: absolute; top: 8px; left: 0"></softwarity-projects>`);

describe('placement', () => {
  afterEach(() => setViewport({ width: 800, height: 600 }));

  describe('closed', () => {
    it('keeps every panel out of the layout', async () => {
      const el = await atRight();
      for (const panel of el.shadowRoot.querySelectorAll('.menu-dropdown, .menu-submenu-content')) {
        expect(getComputedStyle(panel).display).to.equal('none');
      }
    });

    it('does not widen the page, at the right edge of a narrow viewport', async () => {
      await setViewport({ width: 360, height: 640 });
      await atRight();
      await frame();
      expect(pageScrollsSideways()).to.be.false;
    });

    it('does not widen the page at the right edge of a wide viewport either', async () => {
      await setViewport({ width: 1280, height: 720 });
      await atRight();
      await frame();
      expect(pageScrollsSideways()).to.be.false;
    });

    it('does not widen the page once opened and closed again', async () => {
      await setViewport({ width: 360, height: 640 });
      const el = await atRight();
      const p = await openAll(el);
      p.button.click();
      await settle(el);
      expect(getComputedStyle(p.dropdown).display).to.equal('none');
      expect(pageScrollsSideways()).to.be.false;
    });
  });

  describe('open', () => {
    for (const [width, height] of [[360, 640], [800, 600]]) {
      it(`keeps the dropdown and the submenus inside a ${width} px viewport, at the right edge`, async () => {
        await setViewport({ width, height });
        const el = await atRight();
        const p = await openAll(el);
        expectInsideViewport(p.dropdown, 'dropdown');
        expectInsideViewport(p.content(p.section2), 'submenu');
        expectInsideViewport(p.content(p.nested), 'nested submenu');
        expect(pageScrollsSideways()).to.be.false;
      });

      it(`keeps the dropdown and the submenus inside a ${width} px viewport, at the left edge`, async () => {
        await setViewport({ width, height });
        const el = await atLeft();
        const p = await openAll(el);
        expectInsideViewport(p.dropdown, 'dropdown');
        expectInsideViewport(p.content(p.section2), 'submenu');
        expectInsideViewport(p.content(p.nested), 'nested submenu');
        expect(pageScrollsSideways()).to.be.false;
      });
    }

    it('aligns the dropdown with the button', async () => {
      const right = parts(await atRight());
      right.button.click();
      expect(right.dropdown.getBoundingClientRect().right).to.be.closeTo(right.button.getBoundingClientRect().right, 1);

      const left = parts(await atLeft());
      left.button.click();
      expect(left.dropdown.getBoundingClientRect().left).to.be.closeTo(left.button.getBoundingClientRect().left, 1);
    });

    it('opens a submenu to the right when it fits there, beside the dropdown', async () => {
      const el = await atLeft();
      const p = await openAll(el);
      expect(p.section2.dataset.side).to.equal('right');
      expect(p.content(p.section2).getBoundingClientRect().left).to.be.closeTo(p.dropdown.getBoundingClientRect().right, 2);
      // The nested one goes on the same way.
      expect(p.nested.dataset.side).to.equal('right');
      expect(p.content(p.nested).getBoundingClientRect().left).to.be.closeTo(p.content(p.section2).getBoundingClientRect().right, 2);
    });

    it('opens a submenu to the left when it does not fit to the right', async () => {
      const el = await atRight();
      const p = await openAll(el);
      expect(p.section2.dataset.side).to.equal('left');
      expect(p.content(p.section2).getBoundingClientRect().right).to.be.closeTo(p.dropdown.getBoundingClientRect().left, 2);
      // The nested one goes on the same way, not back over the dropdown.
      expect(p.nested.dataset.side).to.equal('left');
      expect(p.content(p.nested).getBoundingClientRect().right).to.be.closeTo(p.content(p.section2).getBoundingClientRect().left, 2);
    });

    it('points the chevrons to the side the submenus open to', async () => {
      const el = await atRight();
      const p = parts(el);
      p.button.click();
      for (const submenu of [p.section1, p.section2]) {
        expect(submenu.dataset.side).to.equal('left');
        expect(getComputedStyle(p.trigger(submenu).querySelector('.chevron')).transform).to.equal('matrix(-1, 0, 0, -1, 0, 0)');
      }

      const other = parts(await atLeft());
      other.button.click();
      expect(other.section2.dataset.side).to.equal('right');
      expect(getComputedStyle(other.trigger(other.section2).querySelector('.chevron')).transform).to.equal('none');
    });

    it('decides the side of each submenu by itself', async () => {
      await setViewport({ width: 800, height: 600 });
      const el = await fixture(html`<softwarity-projects style="position: absolute; top: 8px; left: 300px"></softwarity-projects>`);
      const p = await openAll(el);
      // Room for Section 2 to the right of the dropdown...
      expect(p.section2.dataset.side).to.equal('right');
      // ...but none left to the right of Section 2: the nested one turns back.
      expect(p.nested.dataset.side).to.equal('left');
      expectInsideViewport(p.content(p.section2), 'submenu');
      expectInsideViewport(p.content(p.nested), 'nested submenu');
    });
  });

  describe('resize', () => {
    it('keeps the open panels inside the viewport when it gets narrower', async () => {
      await setViewport({ width: 800, height: 600 });
      const el = await fixture(html`<softwarity-projects style="position: absolute; top: 8px; left: 400px"></softwarity-projects>`);
      const p = await openAll(el);
      expect(p.section2.dataset.side).to.equal('right');

      await setViewport({ width: 600, height: 600 });
      await settle(el);
      expect(p.section2.dataset.side).to.equal('left');
      expectInsideViewport(p.dropdown, 'dropdown');
      expectInsideViewport(p.content(p.section2), 'submenu');
      expectInsideViewport(p.content(p.nested), 'nested submenu');
      expect(pageScrollsSideways()).to.be.false;
    });

    it('keeps the open panels inside the viewport down to a phone', async () => {
      await setViewport({ width: 1024, height: 700 });
      const el = await fixture(html`<softwarity-projects style="position: absolute; top: 8px; right: 0"></softwarity-projects>`);
      const p = await openAll(el);

      await setViewport({ width: 360, height: 640 });
      await settle(el);
      expectInsideViewport(p.dropdown, 'dropdown');
      expectInsideViewport(p.content(p.section2), 'submenu');
      expectInsideViewport(p.content(p.nested), 'nested submenu');
      expect(pageScrollsSideways()).to.be.false;
    });

    it('moves a submenu up when it would run past the bottom of the viewport', async () => {
      await setViewport({ width: 800, height: 600 });
      const el = await fixture(html`<softwarity-projects style="position: absolute; top: 8px; left: 0"></softwarity-projects>`);
      const p = await openAll(el);
      await setViewport({ width: 800, height: 150 });
      await settle(el);
      expect(p.content(p.nested).getBoundingClientRect().bottom).to.be.at.most(document.documentElement.clientHeight);
    });
  });
});
