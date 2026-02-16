class AccessibilityAnalyzer {
    constructor() {
        this.issues = [];
        this.contrastFailures = [];
        this.screenReaderOutput = [];
        this.score = 100;
        this.grade = 'A';
    }

    analyze() {
        this.issues = [];
        this.contrastFailures = [];
        this.screenReaderOutput = [];

        this._checkImages();
        this._checkForms();
        this._checkHeadings();
        this._checkLinks();
        this._checkAria();
        this._checkKeyboard();
        this._checkSemantics();
        this._checkLanguage();
        this._analyzeContrast();
        this._buildScreenReaderOutput();
        this._calculateScore();

        return this.getMetrics();
    }

    _checkImages() {
        const images = document.querySelectorAll('img');
        for (const img of images) {
            if (!img.hasAttribute('alt')) {
                this.issues.push({
                    rule: 'img-alt',
                    severity: 'critical',
                    category: 'Images',
                    element: this._getSelector(img),
                    message: 'Image missing alt attribute',
                    fix: {
                        before: this._getOuterHTML(img),
                        after: this._getOuterHTML(img).replace('<img', '<img alt="Descriptive text"'),
                        description: 'Add descriptive alt text to the image'
                    }
                });
            } else if (img.alt === '' && !img.getAttribute('role')) {
                const parent = img.parentElement;
                const isDecorative = img.getAttribute('aria-hidden') === 'true'
                    || (parent && parent.tagName === 'A' && parent.textContent.trim().length > 0);
                if (!isDecorative) {
                    this.issues.push({
                        rule: 'img-alt-empty',
                        severity: 'moderate',
                        category: 'Images',
                        element: this._getSelector(img),
                        message: 'Image has empty alt but may not be decorative',
                        fix: {
                            before: this._getOuterHTML(img),
                            after: this._getOuterHTML(img).replace('alt=""', 'alt="Descriptive text" role="img"'),
                            description: 'Add descriptive alt or mark as decorative with role="presentation"'
                        }
                    });
                }
            }
        }

        const svgs = document.querySelectorAll('svg:not([aria-hidden="true"])');
        for (const svg of svgs) {
            const hasTitle = svg.querySelector('title');
            const hasAriaLabel = svg.hasAttribute('aria-label') || svg.hasAttribute('aria-labelledby');
            const hasRole = svg.getAttribute('role');

            if (!hasTitle && !hasAriaLabel && hasRole !== 'presentation' && hasRole !== 'none') {
                if (svg.closest('[data-dom-inspector]')) continue;
                if (svg.closest('button, a') && svg.closest('button, a').textContent.trim().length > 0) continue;

                this.issues.push({
                    rule: 'svg-accessible-name',
                    severity: 'moderate',
                    category: 'Images',
                    element: this._getSelector(svg),
                    message: 'SVG missing accessible name',
                    fix: {
                        before: '<svg>...</svg>',
                        after: '<svg aria-label="Description" role="img">...</svg>',
                        description: 'Add aria-label and role="img" to the SVG'
                    }
                });
            }

            if (this.issues.filter(i => i.category === 'Images').length >= 20) break;
        }
    }

    _checkForms() {
        const inputs = document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]), textarea, select');
        for (const input of inputs) {
            const hasLabel = this._hasAssociatedLabel(input);
            const hasAriaLabel = input.hasAttribute('aria-label') || input.hasAttribute('aria-labelledby');
            const hasTitle = input.hasAttribute('title');
            const hasPlaceholder = input.hasAttribute('placeholder');

            if (!hasLabel && !hasAriaLabel && !hasTitle) {
                this.issues.push({
                    rule: 'input-label',
                    severity: 'critical',
                    category: 'Forms',
                    element: this._getSelector(input),
                    message: `${input.tagName.toLowerCase()} missing associated label`,
                    fix: {
                        before: this._getOuterHTML(input),
                        after: `<label for="${input.id || 'input-id'}">${input.type || 'Field'} label</label>\n${this._getOuterHTML(input)}`,
                        description: 'Add a <label> element associated with this input'
                    }
                });
            } else if (!hasLabel && !hasAriaLabel && hasPlaceholder) {
                this.issues.push({
                    rule: 'input-placeholder-label',
                    severity: 'serious',
                    category: 'Forms',
                    element: this._getSelector(input),
                    message: 'Input uses placeholder as only label',
                    fix: {
                        before: this._getOuterHTML(input),
                        after: this._getOuterHTML(input).replace(/<(input|textarea|select)/, '<$1 aria-label="' + (input.placeholder || 'Label') + '"'),
                        description: 'Add aria-label or a visible label element'
                    }
                });
            }

            if (this.issues.filter(i => i.category === 'Forms').length >= 15) break;
        }

        const radioGroups = {};
        const radios = document.querySelectorAll('input[type="radio"]');
        for (const radio of radios) {
            const name = radio.getAttribute('name') || 'unnamed';
            if (!radioGroups[name]) radioGroups[name] = [];
            radioGroups[name].push(radio);
        }
        for (const name of Object.keys(radioGroups)) {
            const group = radioGroups[name];
            if (group.length > 1) {
                const hasFieldset = group[0].closest('fieldset');
                if (!hasFieldset) {
                    this.issues.push({
                        rule: 'radio-group-fieldset',
                        severity: 'serious',
                        category: 'Forms',
                        element: this._getSelector(group[0]),
                        message: `Radio group "${name}" not wrapped in fieldset with legend`,
                        fix: {
                            before: '<input type="radio" name="' + name + '">',
                            after: '<fieldset>\n  <legend>Group label</legend>\n  <input type="radio" name="' + name + '">\n</fieldset>',
                            description: 'Wrap radio group in <fieldset> with <legend>'
                        }
                    });
                }
            }
        }
    }

    _checkHeadings() {
        const headings = document.querySelectorAll('h1, h2, h3, h4, h5, h6');
        const levels = [];
        let h1Count = 0;

        for (const heading of headings) {
            const level = parseInt(heading.tagName[1]);
            levels.push(level);
            if (level === 1) h1Count++;
        }

        if (h1Count === 0 && headings.length > 0) {
            this.issues.push({
                rule: 'heading-missing-h1',
                severity: 'serious',
                category: 'Headings',
                element: 'document',
                message: 'Page has no h1 heading',
                fix: {
                    before: '(no h1)',
                    after: '<h1>Page Title</h1>',
                    description: 'Add an h1 heading as the main page title'
                }
            });
        }

        if (h1Count > 1) {
            this.issues.push({
                rule: 'heading-multiple-h1',
                severity: 'moderate',
                category: 'Headings',
                element: 'document',
                message: `Page has ${h1Count} h1 headings (expected 1)`,
                fix: {
                    before: '<h1>Title 1</h1>...<h1>Title 2</h1>',
                    after: '<h1>Title 1</h1>...<h2>Title 2</h2>',
                    description: 'Use only one h1 per page, demote others to h2'
                }
            });
        }

        for (let i = 1; i < levels.length; i++) {
            if (levels[i] > levels[i - 1] + 1) {
                this.issues.push({
                    rule: 'heading-skip-level',
                    severity: 'moderate',
                    category: 'Headings',
                    element: this._getSelector(headings[i]),
                    message: `Heading level skipped from h${levels[i - 1]} to h${levels[i]}`,
                    fix: {
                        before: `<h${levels[i]}>`,
                        after: `<h${levels[i - 1] + 1}>`,
                        description: `Change to h${levels[i - 1] + 1} to maintain heading hierarchy`
                    }
                });
                if (this.issues.filter(i => i.rule === 'heading-skip-level').length >= 5) break;
            }
        }
    }

    _checkLinks() {
        const links = document.querySelectorAll('a');
        const genericTexts = ['click here', 'here', 'read more', 'more', 'link', 'learn more'];
        let linkIssueCount = 0;

        for (const link of links) {
            if (linkIssueCount >= 10) break;

            const text = (link.textContent || '').trim();
            const ariaLabel = link.getAttribute('aria-label');
            const hasImage = link.querySelector('img[alt]');

            if (!text && !ariaLabel && !hasImage) {
                const hasTitle = link.hasAttribute('title');
                if (!hasTitle) {
                    this.issues.push({
                        rule: 'link-empty',
                        severity: 'critical',
                        category: 'Links',
                        element: this._getSelector(link),
                        message: 'Link has no accessible text',
                        fix: {
                            before: this._getOuterHTML(link),
                            after: this._getOuterHTML(link).replace('</a>', 'Link text</a>'),
                            description: 'Add descriptive text or aria-label to the link'
                        }
                    });
                    linkIssueCount++;
                }
            }

            if (text && genericTexts.includes(text.toLowerCase())) {
                this.issues.push({
                    rule: 'link-generic-text',
                    severity: 'moderate',
                    category: 'Links',
                    element: this._getSelector(link),
                    message: `Link uses generic text "${text}"`,
                    fix: {
                        before: `<a href="...">${text}</a>`,
                        after: '<a href="...">Descriptive action text</a>',
                        description: 'Replace generic link text with a description of the destination'
                    }
                });
                linkIssueCount++;
            }
        }
    }

    _checkAria() {
        const validRoles = [
            'alert', 'alertdialog', 'application', 'article', 'banner', 'button',
            'cell', 'checkbox', 'columnheader', 'combobox', 'complementary',
            'contentinfo', 'definition', 'dialog', 'directory', 'document',
            'feed', 'figure', 'form', 'grid', 'gridcell', 'group', 'heading',
            'img', 'link', 'list', 'listbox', 'listitem', 'log', 'main',
            'marquee', 'math', 'menu', 'menubar', 'menuitem', 'menuitemcheckbox',
            'menuitemradio', 'navigation', 'none', 'note', 'option', 'presentation',
            'progressbar', 'radio', 'radiogroup', 'region', 'row', 'rowgroup',
            'rowheader', 'scrollbar', 'search', 'searchbox', 'separator', 'slider',
            'spinbutton', 'status', 'switch', 'tab', 'table', 'tablist',
            'tabpanel', 'term', 'textbox', 'timer', 'toolbar', 'tooltip',
            'tree', 'treegrid', 'treeitem'
        ];

        const roleElements = document.querySelectorAll('[role]');
        let ariaIssueCount = 0;

        for (const el of roleElements) {
            if (ariaIssueCount >= 10) break;

            const role = el.getAttribute('role');
            if (role && !validRoles.includes(role.toLowerCase())) {
                this.issues.push({
                    rule: 'aria-invalid-role',
                    severity: 'serious',
                    category: 'ARIA',
                    element: this._getSelector(el),
                    message: `Invalid ARIA role "${role}"`,
                    fix: {
                        before: `role="${role}"`,
                        after: 'role="(valid role)"',
                        description: 'Use a valid WAI-ARIA role value'
                    }
                });
                ariaIssueCount++;
            }

            if (role === 'checkbox' || role === 'switch') {
                if (!el.hasAttribute('aria-checked')) {
                    this.issues.push({
                        rule: 'aria-required-attr',
                        severity: 'critical',
                        category: 'ARIA',
                        element: this._getSelector(el),
                        message: `Element with role="${role}" missing required aria-checked`,
                        fix: {
                            before: `role="${role}"`,
                            after: `role="${role}" aria-checked="false"`,
                            description: 'Add the required aria-checked attribute'
                        }
                    });
                    ariaIssueCount++;
                }
            }

            if (role === 'slider' || role === 'progressbar') {
                const required = ['aria-valuenow', 'aria-valuemin', 'aria-valuemax'];
                for (const attr of required) {
                    if (!el.hasAttribute(attr)) {
                        this.issues.push({
                            rule: 'aria-required-attr',
                            severity: 'critical',
                            category: 'ARIA',
                            element: this._getSelector(el),
                            message: `Element with role="${role}" missing required ${attr}`,
                            fix: {
                                before: `role="${role}"`,
                                after: `role="${role}" aria-valuenow="50" aria-valuemin="0" aria-valuemax="100"`,
                                description: `Add the required ${attr} attribute`
                            }
                        });
                        ariaIssueCount++;
                        break;
                    }
                }
            }
        }
    }

    _checkKeyboard() {
        const clickables = document.querySelectorAll('[onclick]');
        let kbIssueCount = 0;

        for (const el of clickables) {
            if (kbIssueCount >= 10) break;

            const tag = el.tagName.toLowerCase();
            if (tag === 'a' || tag === 'button' || tag === 'input' || tag === 'select' || tag === 'textarea') continue;

            const hasTabindex = el.hasAttribute('tabindex');
            const hasRole = el.hasAttribute('role');
            const hasKeyHandler = el.hasAttribute('onkeydown') || el.hasAttribute('onkeyup') || el.hasAttribute('onkeypress');

            if (!hasTabindex || !hasRole) {
                this.issues.push({
                    rule: 'click-no-keyboard',
                    severity: 'critical',
                    category: 'Keyboard',
                    element: this._getSelector(el),
                    message: 'Element has onclick but is not keyboard accessible',
                    fix: {
                        before: `<${tag} onclick="...">`,
                        after: `<${tag} onclick="..." tabindex="0" role="button" onkeydown="...">`,
                        description: 'Add tabindex="0", appropriate role, and keyboard handler'
                    }
                });
                kbIssueCount++;
            }
        }

        const interactives = document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]');
        let noOutlineCount = 0;
        for (const el of interactives) {
            if (noOutlineCount >= 3) break;
            try {
                const style = window.getComputedStyle(el);
                if (style.outlineStyle === 'none' && style.outlineWidth === '0px') {
                    const focusStyle = window.getComputedStyle(el, ':focus');
                    if (!el.classList.toString().includes('focus')) {
                        noOutlineCount++;
                    }
                }
            } catch (e) { }
        }

        if (noOutlineCount > 0) {
            this.issues.push({
                rule: 'focus-visible',
                severity: 'serious',
                category: 'Keyboard',
                element: 'multiple elements',
                message: `${noOutlineCount}+ interactive elements may lack visible focus indicator`,
                fix: {
                    before: 'outline: none;',
                    after: ':focus-visible { outline: 2px solid #4A90D9; outline-offset: 2px; }',
                    description: 'Add visible focus styles using :focus-visible'
                }
            });
        }
    }

    _checkSemantics() {
        const body = document.body;
        if (!body) return;

        const hasMain = body.querySelector('main, [role="main"]');
        const hasNav = body.querySelector('nav, [role="navigation"]');
        const hasBanner = body.querySelector('header, [role="banner"]');
        const hasContentinfo = body.querySelector('footer, [role="contentinfo"]');

        if (!hasMain) {
            this.issues.push({
                rule: 'landmark-main',
                severity: 'serious',
                category: 'Semantics',
                element: 'document',
                message: 'Page missing main landmark',
                fix: {
                    before: '<div class="content">...</div>',
                    after: '<main>...</main>',
                    description: 'Wrap primary content in a <main> element'
                }
            });
        }

        if (!hasNav) {
            this.issues.push({
                rule: 'landmark-nav',
                severity: 'moderate',
                category: 'Semantics',
                element: 'document',
                message: 'Page missing navigation landmark',
                fix: {
                    before: '<div class="nav">...</div>',
                    after: '<nav aria-label="Main">...</nav>',
                    description: 'Use <nav> element for navigation areas'
                }
            });
        }

        const clickableDivs = document.querySelectorAll('div[onclick], span[onclick]');
        let semanticIssueCount = 0;
        for (const el of clickableDivs) {
            if (semanticIssueCount >= 5) break;

            const tag = el.tagName.toLowerCase();
            this.issues.push({
                rule: 'semantic-button',
                severity: 'serious',
                category: 'Semantics',
                element: this._getSelector(el),
                message: `<${tag}> used as interactive element instead of <button>`,
                fix: {
                    before: `<${tag} onclick="...">`,
                    after: '<button type="button" onclick="...">',
                    description: `Replace <${tag}> with <button> for interactive elements`
                }
            });
            semanticIssueCount++;
        }
    }

    _checkLanguage() {
        const html = document.documentElement;
        if (!html.hasAttribute('lang') || html.getAttribute('lang') === '') {
            this.issues.push({
                rule: 'html-lang',
                severity: 'critical',
                category: 'Language',
                element: 'html',
                message: 'Page missing lang attribute on <html>',
                fix: {
                    before: '<html>',
                    after: '<html lang="en">',
                    description: 'Add appropriate lang attribute to the <html> element'
                }
            });
        }

        const langValue = html.getAttribute('lang');
        if (langValue && !/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(langValue)) {
            this.issues.push({
                rule: 'html-lang-valid',
                severity: 'serious',
                category: 'Language',
                element: 'html',
                message: `Invalid lang attribute value "${langValue}"`,
                fix: {
                    before: `lang="${langValue}"`,
                    after: 'lang="en"',
                    description: 'Use a valid BCP 47 language tag'
                }
            });
        }
    }

    _analyzeContrast() {
        const textElements = document.querySelectorAll('p, span, a, li, h1, h2, h3, h4, h5, h6, label, td, th, dt, dd, button');
        let checked = 0;

        for (const el of textElements) {
            if (checked >= 50) break;
            if (!el.textContent.trim()) continue;
            if (el.closest('[data-dom-inspector]')) continue;
            if (!this._isVisible(el)) continue;

            checked++;

            try {
                const style = window.getComputedStyle(el);
                const fgColor = this._parseColor(style.color);
                const bgColor = this._getEffectiveBackground(el);

                if (!fgColor || !bgColor) continue;

                const ratio = this._getContrastRatio(fgColor, bgColor);
                const fontSize = parseFloat(style.fontSize);
                const fontWeight = parseInt(style.fontWeight) || 400;
                const isLargeText = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);

                const aaRequired = isLargeText ? 3 : 4.5;
                const aaaRequired = isLargeText ? 4.5 : 7;

                const passAA = ratio >= aaRequired;
                const passAAA = ratio >= aaaRequired;

                if (!passAA) {
                    this.contrastFailures.push({
                        element: this._getSelector(el),
                        text: el.textContent.trim().substring(0, 30),
                        foreground: this._colorToHex(fgColor),
                        background: this._colorToHex(bgColor),
                        ratio: Math.round(ratio * 100) / 100,
                        requiredAA: aaRequired,
                        requiredAAA: aaaRequired,
                        isLargeText: isLargeText,
                        passAA: false,
                        passAAA: false
                    });

                    this.issues.push({
                        rule: 'color-contrast',
                        severity: ratio < 2 ? 'critical' : 'serious',
                        category: 'Contrast',
                        element: this._getSelector(el),
                        message: `Contrast ratio ${ratio.toFixed(2)}:1 fails AA (needs ${aaRequired}:1)`,
                        fix: {
                            before: `color: ${this._colorToHex(fgColor)}; background: ${this._colorToHex(bgColor)}`,
                            after: `Adjust colors to achieve at least ${aaRequired}:1 contrast ratio`,
                            description: 'Increase the contrast between text and background colors'
                        }
                    });
                } else if (!passAAA) {
                    this.contrastFailures.push({
                        element: this._getSelector(el),
                        text: el.textContent.trim().substring(0, 30),
                        foreground: this._colorToHex(fgColor),
                        background: this._colorToHex(bgColor),
                        ratio: Math.round(ratio * 100) / 100,
                        requiredAA: aaRequired,
                        requiredAAA: aaaRequired,
                        isLargeText: isLargeText,
                        passAA: true,
                        passAAA: false
                    });
                }

                if (this.contrastFailures.length >= 20) break;
            } catch (e) { }
        }
    }

    _buildScreenReaderOutput() {
        this.screenReaderOutput = [];
        const walker = document.createTreeWalker(
            document.body,
            NodeFilter.SHOW_ELEMENT,
            {
                acceptNode: (node) => {
                    if (node.closest('[data-dom-inspector]')) return NodeFilter.FILTER_REJECT;
                    if (node.getAttribute('aria-hidden') === 'true') return NodeFilter.FILTER_REJECT;
                    if (!this._isVisible(node) && node.getAttribute('role') !== 'alert') return NodeFilter.FILTER_REJECT;
                    return NodeFilter.FILTER_ACCEPT;
                }
            }
        );

        let count = 0;
        let node;
        while ((node = walker.nextNode()) && count < 100) {
            const entry = this._getScreenReaderEntry(node);
            if (entry) {
                this.screenReaderOutput.push(entry);
                count++;
            }
        }
    }

    _getScreenReaderEntry(el) {
        const tag = el.tagName.toLowerCase();
        const role = el.getAttribute('role') || this._getImplicitRole(tag);

        if (!role && !['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'a', 'button', 'input', 'select', 'textarea', 'img', 'nav', 'main', 'header', 'footer', 'form', 'table', 'th', 'td', 'li', 'figure', 'figcaption'].includes(tag)) {
            return null;
        }

        let name = '';

        const ariaLabel = el.getAttribute('aria-label');
        if (ariaLabel) {
            name = ariaLabel;
        } else {
            const labelledBy = el.getAttribute('aria-labelledby');
            if (labelledBy) {
                const labelEl = document.getElementById(labelledBy);
                if (labelEl) name = labelEl.textContent.trim();
            }
        }

        if (!name && (tag === 'input' || tag === 'textarea' || tag === 'select')) {
            const id = el.getAttribute('id');
            if (id) {
                const label = document.querySelector(`label[for="${id}"]`);
                if (label) name = label.textContent.trim();
            }
        }

        if (!name && tag === 'img') {
            name = el.getAttribute('alt') || '';
        }

        if (!name) {
            name = el.getAttribute('title') || '';
        }

        if (!name) {
            const directText = Array.from(el.childNodes)
                .filter(n => n.nodeType === Node.TEXT_NODE)
                .map(n => n.textContent.trim())
                .join(' ')
                .trim();
            if (directText) name = directText.substring(0, 60);
        }

        if (!name && !role) return null;

        let level = null;
        if (/^h[1-6]$/.test(tag)) {
            level = parseInt(tag[1]);
        }

        let landmark = null;
        const landmarkMap = {
            'banner': 'Banner',
            'navigation': 'Navigation',
            'main': 'Main',
            'contentinfo': 'Content Info',
            'complementary': 'Complementary',
            'search': 'Search',
            'form': 'Form',
            'region': 'Region'
        };
        if (landmarkMap[role]) {
            landmark = landmarkMap[role];
        }

        return {
            role: role || tag,
            name: name || '(no accessible name)',
            level: level,
            landmark: landmark,
            tag: tag
        };
    }

    _getImplicitRole(tag) {
        const roleMap = {
            'a': 'link',
            'button': 'button',
            'h1': 'heading',
            'h2': 'heading',
            'h3': 'heading',
            'h4': 'heading',
            'h5': 'heading',
            'h6': 'heading',
            'img': 'img',
            'input': 'textbox',
            'select': 'combobox',
            'textarea': 'textbox',
            'nav': 'navigation',
            'main': 'main',
            'header': 'banner',
            'footer': 'contentinfo',
            'aside': 'complementary',
            'form': 'form',
            'table': 'table',
            'ul': 'list',
            'ol': 'list',
            'li': 'listitem',
            'dialog': 'dialog',
            'progress': 'progressbar'
        };
        return roleMap[tag] || null;
    }

    _calculateScore() {
        const deductions = { critical: 10, serious: 5, moderate: 2, minor: 1 };
        this.score = 100;

        for (const issue of this.issues) {
            this.score -= deductions[issue.severity] || 1;
        }

        this.score = Math.max(0, Math.min(100, this.score));

        if (this.score >= 90) this.grade = 'A';
        else if (this.score >= 80) this.grade = 'B';
        else if (this.score >= 70) this.grade = 'C';
        else if (this.score >= 60) this.grade = 'D';
        else this.grade = 'F';
    }

    _hasAssociatedLabel(input) {
        if (input.id) {
            const label = document.querySelector(`label[for="${input.id}"]`);
            if (label) return true;
        }
        if (input.closest('label')) return true;
        return false;
    }

    _isVisible(el) {
        try {
            const style = window.getComputedStyle(el);
            return style.display !== 'none'
                && style.visibility !== 'hidden'
                && style.opacity !== '0'
                && el.offsetWidth > 0
                && el.offsetHeight > 0;
        } catch (e) {
            return false;
        }
    }

    _getSelector(el) {
        if (!el || !el.tagName) return 'unknown';

        let selector = el.tagName.toLowerCase();
        if (el.id) {
            selector += '#' + el.id;
        } else if (el.className && typeof el.className === 'string') {
            const cls = el.className.trim().split(/\s+/).slice(0, 2).join('.');
            if (cls) selector += '.' + cls;
        }
        return selector;
    }

    _getOuterHTML(el) {
        const clone = el.cloneNode(false);
        let html = clone.outerHTML;
        if (html.length > 100) {
            html = html.substring(0, 100) + '...';
        }
        return html;
    }

    _parseColor(colorStr) {
        if (!colorStr) return null;

        let match = colorStr.match(/rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)/);
        if (match) {
            return {
                r: parseInt(match[1]),
                g: parseInt(match[2]),
                b: parseInt(match[3]),
                a: match[4] !== undefined ? parseFloat(match[4]) : 1
            };
        }
        return null;
    }

    _getEffectiveBackground(el) {
        let current = el;
        let bgColor = null;

        while (current && current !== document.documentElement) {
            try {
                const style = window.getComputedStyle(current);
                const bg = this._parseColor(style.backgroundColor);

                if (bg && bg.a > 0) {
                    if (bg.a >= 1) {
                        return bg;
                    }
                    if (!bgColor) {
                        bgColor = bg;
                    } else {
                        bgColor = this._blendColors(bg, bgColor);
                    }
                    if (bgColor.a >= 1) return bgColor;
                }
            } catch (e) { }
            current = current.parentElement;
        }

        return bgColor || { r: 255, g: 255, b: 255, a: 1 };
    }

    _blendColors(fg, bg) {
        const a = fg.a;
        return {
            r: Math.round(fg.r * a + bg.r * (1 - a)),
            g: Math.round(fg.g * a + bg.g * (1 - a)),
            b: Math.round(fg.b * a + bg.b * (1 - a)),
            a: 1
        };
    }

    _getLuminance(color) {
        const rsRGB = color.r / 255;
        const gsRGB = color.g / 255;
        const bsRGB = color.b / 255;

        const r = rsRGB <= 0.03928 ? rsRGB / 12.92 : Math.pow((rsRGB + 0.055) / 1.055, 2.4);
        const g = gsRGB <= 0.03928 ? gsRGB / 12.92 : Math.pow((gsRGB + 0.055) / 1.055, 2.4);
        const b = bsRGB <= 0.03928 ? bsRGB / 12.92 : Math.pow((bsRGB + 0.055) / 1.055, 2.4);

        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }

    _getContrastRatio(fg, bg) {
        const lum1 = this._getLuminance(fg);
        const lum2 = this._getLuminance(bg);
        const lighter = Math.max(lum1, lum2);
        const darker = Math.min(lum1, lum2);
        return (lighter + 0.05) / (darker + 0.05);
    }

    _colorToHex(color) {
        if (!color) return '#000000';
        const r = Math.min(255, Math.max(0, color.r)).toString(16).padStart(2, '0');
        const g = Math.min(255, Math.max(0, color.g)).toString(16).padStart(2, '0');
        const b = Math.min(255, Math.max(0, color.b)).toString(16).padStart(2, '0');
        return '#' + r + g + b;
    }

    getMetrics() {
        const severityCounts = { critical: 0, serious: 0, moderate: 0, minor: 0 };
        for (const issue of this.issues) {
            if (severityCounts[issue.severity] !== undefined) {
                severityCounts[issue.severity]++;
            }
        }

        const categories = {};
        for (const issue of this.issues) {
            if (!categories[issue.category]) {
                categories[issue.category] = [];
            }
            categories[issue.category].push(issue);
        }

        return {
            score: this.score,
            grade: this.grade,
            totalIssues: this.issues.length,
            severityCounts: severityCounts,
            issuesByCategory: categories,
            contrastFailures: this.contrastFailures,
            screenReaderOutput: this.screenReaderOutput,
            issues: this.issues
        };
    }
}

if (typeof window !== 'undefined') {
    window.AccessibilityAnalyzer = AccessibilityAnalyzer;
}
