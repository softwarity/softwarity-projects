# @softwarity/projects

A menu button Web Component with cascading submenus, built from Markdown at build time.

## Installation

```bash
npm install @softwarity/projects
```

## Usage

```html
<script type="module">
  import '@softwarity/projects';
</script>

<softwarity-projects></softwarity-projects>
```

Or via CDN:

```html
<script type="module" src="https://unpkg.com/@softwarity/projects"></script>

<softwarity-projects></softwarity-projects>
```

## Configuration

Create a `PROJECTS.md` file at the root of your project:

```markdown
# Menu Title

## Section 1
- [Link 1](https://example.com/1)
- [Link 2](https://example.com/2)

---

## Section 2
- [Link 3](https://example.com/3)

### Subsection
- [Link 4](https://example.com/4)
```

### Markdown syntax

| Syntax | Description |
|--------|-------------|
| `# Title` | Button label |
| `## Section` | Submenu with cascading content |
| `### Subsection` | Nested submenu inside a section |
| `- [text](url)` | Link item |
| `---` | Separator (between sections or inside subsections) |

## Features

- Cascading submenus, opened by hover, focus, click or tap
- Stays inside the viewport: the dropdown aligns with the button on the side
  that has room, and each submenu opens to the right if it fits there, else to
  the left (a nested one keeps going the way its parent went), its chevron
  pointing that way; placement is measured on open and again on resize
- Closed, the menu is out of the layout (`display: none`): it never widens the
  page, wherever the button sits
- Keyboard and screen reader support (see below)
- Supports `color-scheme: light dark`
- Material Symbols icons, drawn inline as SVG (no font to load)
- Menu data embedded at build time (no runtime fetch)

## Accessibility

The button is a menu button (`aria-haspopup="menu"`, `aria-expanded`); the
dropdown and each submenu are `role="menu"`, their links and submenu triggers
`role="menuitem"`. The triggers are buttons, with `aria-expanded`.

| Key | Action |
|-----|--------|
| `Enter`, `Space`, `ArrowDown` on the button | Opens the menu and focuses its first item (`ArrowUp`: its last) |
| `ArrowDown` / `ArrowUp` | Next / previous item of the current level (wraps around) |
| `Home` / `End` | First / last item of the current level |
| `Enter`, `Space`, or the arrow toward the submenu's side | Opens the submenu and focuses its first item |
| The arrow back toward the parent | Closes the submenu, focus back on its trigger |
| `Escape` | Closes the innermost open level, focus back on its trigger; on the top level, closes the menu and focuses the button |
| `Tab` | Moves on; focus leaving the component closes the menu |

A submenu trigger also opens its submenu when it gets the focus. On a touch
screen, a tap on a trigger opens its submenu and a second tap closes it. A tap
or click outside the menu closes it, and so does following one of its links.

## Icons

The component draws five [Material Symbols](https://fonts.google.com/icons)
(Outlined, weight 400) as inline SVG:

- `expand_more` - Button dropdown indicator
- `chevron_right` - Submenu indicator (turned over when the submenu opens to the left)
- `open_in_new` - External link indicator
- `favorite` - Sponsor link

It loads no font and adds nothing to the page. Versions up to 1.0.33 added a
Google Fonts stylesheet for these icons: the whole variable font, 4 MB, which
also replaced the page's own Material Symbols font when it had one.

## License

MIT
