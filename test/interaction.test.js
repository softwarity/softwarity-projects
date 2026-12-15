import { expect, fixture, html } from '@open-wc/testing';
import { executeServerCommand, resetMouse, sendKeys, sendMouse } from '@web/test-runner-commands';
import '../src/softwarity-projects.ts';

/*
 * The test menu (web-test-runner.config.js): "Section 1" with two links,
 * a separator, "Section 2" with the nested "SubSection 1", then Sponsor.
 */

const frame = () => new Promise(resolve => requestAnimationFrame(() => resolve()));

function parts(el) {
  const root = el.shadowRoot;
  const [section1, section2] = root.querySelectorAll('.menu-dropdown > .menu-submenu');
  const nested = section2.querySelector('.menu-submenu');
  return {
    button: root.querySelector('.menu-button'),
    dropdown: root.querySelector('.menu-dropdown'),
    sponsor: root.querySelector('.menu-sponsor'),
    section1,
    section2,
    nested,
    content: submenu => submenu.querySelector(':scope > .menu-submenu-content'),
    trigger: submenu => submenu.querySelector(':scope > .menu-submenu-trigger'),
    links: submenu => [...submenu.querySelectorAll(':scope > .menu-submenu-content > .menu-item')],
  };
}

const focused = el => el.shadowRoot.activeElement;
const expanded = node => node.getAttribute('aria-expanded');
const isOpen = (p, submenu) => expanded(p.trigger(submenu)) === 'true' && p.content(submenu).classList.contains('open');

function center(node) {
  const rect = node.getBoundingClientRect();
  return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) };
}

async function tap(node) {
  await executeServerCommand('tap', center(node));
  await frame();
}

async function hover(node) {
  const { x, y } = center(node);
  await sendMouse({ type: 'move', position: [x, y] });
  await frame();
}

async function press(key) {
  await sendKeys({ press: key });
  await frame();
}

describe('accessibility', () => {
  it('makes the button a menu button whose aria-expanded follows the menu', async () => {
    const el = await fixture(html`<softwarity-projects></softwarity-projects>`);
    const p = parts(el);
    expect(p.button.getAttribute('aria-haspopup')).to.equal('menu');
    expect(el.shadowRoot.getElementById(p.button.getAttribute('aria-controls'))).to.equal(p.dropdown);
    expect(p.dropdown.getAttribute('role')).to.equal('menu');

    expect(expanded(p.button)).to.equal('false');
    p.button.click();
    expect(expanded(p.button)).to.equal('true');
    p.button.click();
    expect(expanded(p.button)).to.equal('false');
    p.button.click();
    document.body.click();
    expect(expanded(p.button)).to.equal('false');
  });

  it('makes each submenu trigger a focusable button with aria-expanded', async () => {
    const el = await fixture(html`<softwarity-projects></softwarity-projects>`);
    const p = parts(el);
    for (const submenu of [p.section1, p.section2, p.nested]) {
      const trigger = p.trigger(submenu);
      expect(trigger.tagName).to.equal('BUTTON');
      expect(trigger.type).to.equal('button');
      expect(trigger.tabIndex).to.equal(0);
      expect(trigger.getAttribute('role')).to.equal('menuitem');
      expect(trigger.getAttribute('aria-haspopup')).to.equal('menu');
      expect(expanded(trigger)).to.equal('false');
      const content = el.shadowRoot.getElementById(trigger.getAttribute('aria-controls'));
      expect(content).to.equal(p.content(submenu));
      expect(content.getAttribute('role')).to.equal('menu');
    }
  });

  it('toggles aria-expanded of a submenu trigger on click', async () => {
    const el = await fixture(html`<softwarity-projects></softwarity-projects>`);
    const p = parts(el);
    p.button.click();
    p.trigger(p.section2).click();
    expect(expanded(p.trigger(p.section2))).to.equal('true');
    p.trigger(p.section2).click();
    expect(expanded(p.trigger(p.section2))).to.equal('false');
  });

  it('gives the links and the separators their roles in the menu', async () => {
    const el = await fixture(html`<softwarity-projects></softwarity-projects>`);
    for (const link of el.shadowRoot.querySelectorAll('.menu-item, .menu-sponsor')) {
      expect(link.getAttribute('role')).to.equal('menuitem');
    }
    for (const separator of el.shadowRoot.querySelectorAll('.menu-separator')) {
      expect(separator.getAttribute('role')).to.equal('separator');
    }
  });
});

describe('keyboard', () => {
  it('opens the menu from the button and focuses its first item', async () => {
    const el = await fixture(html`<softwarity-projects></softwarity-projects>`);
    const p = parts(el);
    p.button.focus();
    await press('Enter');
    expect(expanded(p.button)).to.equal('true');
    expect(focused(el)).to.equal(p.trigger(p.section1));
  });

  it('opens a submenu when its trigger gets the focus', async () => {
    const el = await fixture(html`<softwarity-projects></softwarity-projects>`);
    const p = parts(el);
    p.button.focus();
    await press('ArrowDown');
    expect(isOpen(p, p.section1)).to.be.true;
    await press('ArrowDown');
    expect(focused(el)).to.equal(p.trigger(p.section2));
    expect(isOpen(p, p.section2)).to.be.true;
    expect(isOpen(p, p.section1)).to.be.false;
  });

  it('moves between the items of a level with the arrows', async () => {
    const el = await fixture(html`<softwarity-projects></softwarity-projects>`);
    const p = parts(el);
    p.button.focus();
    await press('ArrowDown');
    expect(focused(el)).to.equal(p.trigger(p.section1));
    await press('ArrowDown');
    expect(focused(el)).to.equal(p.trigger(p.section2));
    await press('ArrowDown');
    expect(focused(el)).to.equal(p.sponsor);
    await press('ArrowDown');
    expect(focused(el), 'wraps around').to.equal(p.trigger(p.section1));
    await press('ArrowUp');
    expect(focused(el), 'wraps around').to.equal(p.sponsor);
    await press('ArrowUp');
    expect(focused(el)).to.equal(p.trigger(p.section2));
    await press('Home');
    expect(focused(el)).to.equal(p.trigger(p.section1));
    await press('End');
    expect(focused(el)).to.equal(p.sponsor);
  });

  it('moves between the items of a submenu with the arrows', async () => {
    const el = await fixture(html`<softwarity-projects></softwarity-projects>`);
    const p = parts(el);
    const [link1, link2] = p.links(p.section1);
    p.button.focus();
    await press('ArrowDown');
    await press('ArrowRight');
    expect(focused(el)).to.equal(link1);
    await press('ArrowDown');
    expect(focused(el)).to.equal(link2);
    await press('ArrowDown');
    expect(focused(el)).to.equal(link1);
    await press('ArrowUp');
    expect(focused(el)).to.equal(link2);
  });

  it('opens a submenu with Enter, Space or the arrow toward its side, and closes it with the other arrow', async () => {
    const el = await fixture(html`<softwarity-projects></softwarity-projects>`);
    const p = parts(el);
    const [link1] = p.links(p.section1);
    p.button.focus();
    await press('ArrowDown');
    expect(p.section1.dataset.side).to.equal('right');

    await press('ArrowRight');
    expect(focused(el)).to.equal(link1);
    await press('ArrowLeft');
    expect(focused(el)).to.equal(p.trigger(p.section1));
    expect(isOpen(p, p.section1)).to.be.false;

    await press('Enter');
    expect(isOpen(p, p.section1)).to.be.true;
    expect(focused(el)).to.equal(link1);
    await press('Escape');
    expect(isOpen(p, p.section1)).to.be.false;

    await press('Space');
    expect(isOpen(p, p.section1)).to.be.true;
    expect(focused(el)).to.equal(link1);
  });

  it('turns the arrows round for a submenu that opens to the left', async () => {
    const el = await fixture(html`<softwarity-projects style="position: absolute; top: 8px; right: 0"></softwarity-projects>`);
    const p = parts(el);
    const [link1] = p.links(p.section1);
    p.button.focus();
    await press('ArrowDown');
    expect(p.section1.dataset.side).to.equal('left');
    await press('ArrowRight');
    expect(focused(el), 'ArrowRight does not enter it').to.equal(p.trigger(p.section1));
    await press('ArrowLeft');
    expect(focused(el)).to.equal(link1);
    await press('ArrowRight');
    expect(focused(el)).to.equal(p.trigger(p.section1));
    expect(isOpen(p, p.section1)).to.be.false;
  });

  it('closes the innermost open level on Escape and focuses its trigger, then the menu', async () => {
    const el = await fixture(html`<softwarity-projects></softwarity-projects>`);
    const p = parts(el);
    p.button.focus();
    await press('ArrowDown');
    await press('ArrowDown');
    await press('ArrowRight');
    expect(focused(el)).to.equal(p.trigger(p.nested));
    await press('ArrowRight');
    expect(focused(el)).to.equal(p.links(p.nested)[0]);
    expect(isOpen(p, p.section2) && isOpen(p, p.nested)).to.be.true;

    await press('Escape');
    expect(isOpen(p, p.nested)).to.be.false;
    expect(isOpen(p, p.section2)).to.be.true;
    expect(focused(el)).to.equal(p.trigger(p.nested));

    await press('Escape');
    expect(isOpen(p, p.section2)).to.be.false;
    expect(expanded(p.button)).to.equal('true');
    expect(focused(el)).to.equal(p.trigger(p.section2));

    await press('Escape');
    expect(expanded(p.button)).to.equal('false');
    expect(p.dropdown.classList.contains('open')).to.be.false;
    expect(focused(el)).to.equal(p.button);
  });

  it('closes the menu on Escape from the button', async () => {
    const el = await fixture(html`<softwarity-projects></softwarity-projects>`);
    const p = parts(el);
    p.button.click();
    p.button.focus();
    await press('Escape');
    expect(expanded(p.button)).to.equal('false');
    expect(focused(el)).to.equal(p.button);
  });

  it('closes the menu when the focus leaves it', async () => {
    const wrapper = await fixture(html`<div><softwarity-projects></softwarity-projects><button id="after">After</button></div>`);
    const el = wrapper.querySelector('softwarity-projects');
    const p = parts(el);
    p.button.focus();
    await press('ArrowUp');
    expect(focused(el)).to.equal(p.sponsor);
    await press('Tab');
    expect(document.activeElement).to.equal(wrapper.querySelector('#after'));
    expect(expanded(p.button)).to.equal('false');
  });

  it('stays open while the focus moves inside it', async () => {
    const el = await fixture(html`<softwarity-projects></softwarity-projects>`);
    const p = parts(el);
    p.button.focus();
    await press('ArrowDown');
    await press('Tab');
    expect(focused(el)).to.equal(p.links(p.section1)[0]);
    await press('Shift+Tab');
    await press('Shift+Tab');
    expect(focused(el)).to.equal(p.button);
    expect(expanded(p.button)).to.equal('true');
  });
});

describe('pointer', () => {
  afterEach(() => resetMouse());

  it('opens a submenu on a tap and closes it on a second one', async () => {
    const el = await fixture(html`<softwarity-projects></softwarity-projects>`);
    const p = parts(el);
    await tap(p.button);
    expect(expanded(p.button)).to.equal('true');

    await tap(p.trigger(p.section2));
    expect(isOpen(p, p.section2)).to.be.true;
    await tap(p.trigger(p.nested));
    expect(isOpen(p, p.nested)).to.be.true;
    await tap(p.trigger(p.nested));
    expect(isOpen(p, p.nested)).to.be.false;
    expect(isOpen(p, p.section2)).to.be.true;

    await tap(p.trigger(p.section1));
    expect(isOpen(p, p.section1)).to.be.true;
    expect(isOpen(p, p.section2), 'one submenu open at a time').to.be.false;
  });

  it('closes on a tap outside', async () => {
    const el = await fixture(html`<softwarity-projects></softwarity-projects>`);
    const p = parts(el);
    await tap(p.button);
    await tap(p.trigger(p.section2));
    await executeServerCommand('tap', { x: 700, y: 500 });
    await frame();
    expect(expanded(p.button)).to.equal('false');
  });

  it('opens a submenu on hover and closes it when the mouse leaves', async () => {
    const el = await fixture(html`<softwarity-projects></softwarity-projects>`);
    const p = parts(el);
    p.button.click();
    await hover(p.trigger(p.section1));
    expect(isOpen(p, p.section1)).to.be.true;
    await hover(p.trigger(p.section2));
    expect(isOpen(p, p.section1)).to.be.false;
    expect(isOpen(p, p.section2)).to.be.true;
    await hover(p.trigger(p.nested));
    expect(isOpen(p, p.nested)).to.be.true;
    await sendMouse({ type: 'move', position: [790, 590] });
    await frame();
    expect(isOpen(p, p.section2)).to.be.false;
    expect(isOpen(p, p.nested)).to.be.false;
    expect(expanded(p.button), 'the menu itself stays open').to.equal('true');
  });

  it('keeps open the submenu the mouse opened when its trigger is clicked, and closes it on a second click', async () => {
    const el = await fixture(html`<softwarity-projects></softwarity-projects>`);
    const p = parts(el);
    p.button.click();
    const { x, y } = center(p.trigger(p.section1));
    await sendMouse({ type: 'click', position: [x, y] });
    await frame();
    expect(isOpen(p, p.section1)).to.be.true;
    await sendMouse({ type: 'click', position: [x, y] });
    await frame();
    expect(isOpen(p, p.section1)).to.be.false;
  });

  it('closes the menu when a link is followed', async () => {
    const el = await fixture(html`<softwarity-projects></softwarity-projects>`);
    const p = parts(el);
    p.button.click();
    p.trigger(p.section1).click();
    const [link] = p.links(p.section1);
    link.addEventListener('click', event => event.preventDefault());
    link.click();
    expect(expanded(p.button)).to.equal('false');
  });
});
