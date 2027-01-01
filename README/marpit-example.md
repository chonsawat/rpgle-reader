---
# 1. GLOBAL DIRECTIVES (Front-matter)
marp: true
theme: default
paginate: true
header: "Marpit Feature Showcase"
footer: "© 2027 Presentation Demo"
backgroundColor: "#ffffff"
color: "#222222"
style: |
  /* Global custom CSS injected into the slide deck */
  section.lead h1 {
    text-align: center;
    color: #0284c7;
  }
  .columns {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
  }
---

<!-- 2. LOCAL DIRECTIVES (Apply to current slide and subsequent slides unless prefixed with _) -->
<!-- _class: lead -->
<!-- _paginate: skip -->
<!-- _header: "" -->
<!-- _footer: "" -->

# Marpit Full Feature Showcase
### Markdown-based Slide Deck Framework

Presenter Notes:
This is a standard HTML comment not starting with a directive key.
Tools like Marp CLI use non-directive comments as speaker notes!

---

## 3. Slide Splitting & Standard Markdown

Marpit splits slides using horizontal rulers (`---`, `___`, `***`, or `- - -`).

- **Bold**, *Italic*, ~~Strikethrough~~, and `Inline Code`
- Blockquotes and Tables work out of the box:

| Syntax | Purpose | Scope |
| :--- | :--- | :--- |
| `key: val` | Persistent local directive | Current + following slides |
| `_key: val` | Spot local directive | Current slide only |

> "Write slides with plain Markdown and style them with CSS."

---

## 4. Fragmented Lists (Step-by-Step Build)

Use `*` for unordered fragments or `1)` for ordered fragments (instead of `-` and `1.`).

* First point appears on step 1
* Second point appears on step 2
* Third point appears on step 3

1) Ordered fragment one
2) Ordered fragment two

---

## 5. Extended Image Syntax: Sizing & Filters

Control dimensions and apply CSS filters directly inside the alt text:

![w:220px](https://picsum.photos)
![h:180px blur:2px](https://picsum.photos)
![w:220px grayscale:1 drop-shadow:0,5px,10px,rgba(0,0,0,0.4)](https://picsum.photos)

*Supported filters: `blur`, `brightness`, `contrast`, `drop-shadow`, `grayscale`, `hue-rotate`, `invert`, `opacity`, `saturate`, `sepia`.*

---

<!-- _color: #ffffff -->
<!-- _backgroundColor: #0f172a -->

## 6. Full Background Image & Directives

Adding the `bg` keyword turns an image into the slide background.

![bg brightness:0.4](https://picsum.photos)

- Keywords: `cover` (default), `contain` / `fit`, `auto`, or percentage (`150%`)
- Spot directives (`_color`) keep text readable over dark backgrounds

---

## 7. Split & Multiple Backgrounds

![bg left:40%](https://picsum.photos)
![bg](https://picsum.photos)

### Split Layout
Use `bg left` or `bg right` (with optional percentages like `left:40%`) to automatically shrink slide content to the opposite side.

*(Note: Multiple and split backgrounds require Marpit's inline SVG mode, which is enabled by default in Marp Core / VS Code / CLI).*

---

## 8. Scoped Styles & Custom HTML/CSS Layouts

<style scoped>
h2 {
  color: #dc2626;
  border-bottom: 2px solid #dc2626;
}
</style>

A `<style scoped>` block modifies **only this single slide**.

<div class="columns">
<div>

### Left Column
- Uses CSS Grid defined in front-matter
- Ideal for side-by-side comparisons

</div>
<div>

### Right Column
```javascript
const marpit = new Marpit({
  inlineSVG: true,
  markdown: { html: true }
});
```

</div>
</div>

---

<!-- _paginate: hold -->

## 9. Pagination Control

Check the page number in the corner:
- `_paginate: false` or `_paginate: skip` hides the number and skips counting.
- `_paginate: hold` freezes the page number at the previous slide's count.
