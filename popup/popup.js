class DOMTreeVisualizer {
    constructor(container) {
        this.container = container;
        this.expandedNodes = new Set();
    }

    render(tree) {
        if (!tree) {
            this.container.innerHTML = '<div class="text-gray-500 text-center py-4">No data</div>';
            return;
        }
        this.container.innerHTML = this.renderNode(tree, 0);
        this.attachListeners();
    }

    renderNode(node, depth) {
        if (!node) return '';
        const depthColor = depth > 15 ? 'text-red-400' : depth > 10 ? 'text-orange-400' : 'text-green-400';
        const borderColor = depth > 15 ? 'border-red-500/30' : depth > 10 ? 'border-orange-500/30' : 'border-green-500/30';
        const hasChildren = node.children && node.children.length > 0;
        const nodeId = 'node-' + depth + '-' + node.tagName + '-' + Math.random().toString(36).substr(2, 9);
        const isExpanded = this.expandedNodes.has(nodeId) || depth < 2;

        let label = '<span class="text-indigo-400">' + node.tagName + '</span>';
        if (node.id) label += '<span class="text-yellow-400">#' + node.id + '</span>';
        if (node.className) label += '<span class="text-cyan-400">.' + node.className.split(' ')[0] + '</span>';

        let html = '<div class="tree-node pl-' + Math.min(depth * 2, 8) + ' border-l-2 ' + borderColor + '" data-node-id="' + nodeId + '">';
        html += '<div class="flex items-center gap-1 py-0.5 hover:bg-gray-700/30 rounded px-1 cursor-pointer node-toggle" data-target="' + nodeId + '">';
        if (hasChildren) {
            html += '<i class="fas fa-chevron-' + (isExpanded ? 'down' : 'right') + ' text-gray-500 text-[10px] w-3 chevron"></i>';
        } else {
            html += '<span class="w-3"></span>';
        }
        html += label;
        if (node.childCount > 0) html += '<span class="text-gray-500 ml-1">(' + node.childCount + ')</span>';
        html += '<span class="' + depthColor + ' ml-auto text-[10px]">d:' + depth + '</span>';
        html += '</div>';

        if (hasChildren) {
            html += '<div class="children ' + (isExpanded ? '' : 'hidden') + '" data-children="' + nodeId + '">';
            for (const child of node.children) {
                html += this.renderNode(child, depth + 1);
            }
            if (node.hasMore) {
                html += '<div class="pl-4 text-gray-500 text-[10px] py-0.5">... +' + node.hasMore + ' more</div>';
            }
            html += '</div>';
        }
        html += '</div>';
        return html;
    }

    attachListeners() {
        this.container.querySelectorAll('.node-toggle').forEach(function (toggle) {
            toggle.addEventListener('click', function (e) {
                var targetId = e.currentTarget.dataset.target;
                var container = e.currentTarget.closest('.tab-content') || document;
                var children = container.querySelector('[data-children="' + targetId + '"]');
                var chevron = e.currentTarget.querySelector('.chevron');
                if (children) {
                    children.classList.toggle('hidden');
                    if (chevron) {
                        chevron.classList.toggle('fa-chevron-right');
                        chevron.classList.toggle('fa-chevron-down');
                    }
                }
            });
        });
    }

    expandAll() {
        this.container.querySelectorAll('.children').forEach(function (el) { el.classList.remove('hidden'); });
        this.container.querySelectorAll('.chevron').forEach(function (el) {
            el.classList.remove('fa-chevron-right');
            el.classList.add('fa-chevron-down');
        });
    }
}


class ComponentTreeVisualizer {
    constructor(container) {
        this.container = container;
        this.expandedNodes = new Set();
    }

    render(tree) {
        if (!tree) {
            this.container.innerHTML = '<div class="text-gray-500 text-center py-4">No component data</div>';
            return;
        }
        if (tree.fallback) {
            this.container.innerHTML = '<div class="text-gray-500 text-center py-4">Component tree not available for this framework version</div>';
            return;
        }
        this.container.innerHTML = this.renderComponentNode(tree, 0);
        this.attachListeners();
    }

    renderComponentNode(node, depth) {
        if (!node || node.type !== 'component') return '';
        var nodeId = 'comp-' + depth + '-' + node.name + '-' + Math.random().toString(36).substr(2, 9);
        var hasChildren = node.children && node.children.length > 0;
        var isExpanded = this.expandedNodes.has(nodeId) || depth < 2;
        var renderBadgeClass = this._getSeverityBadgeClass(this._getRenderSeverity(node.renderCount));

        var propsHtml = '';
        if (node.props && node.props.length > 0) {
            var propsStr = node.props.map(function (p) { return p.key + '=' + p.value; }).join(' ');
            propsHtml = '<span class="text-gray-600 ml-1 truncate max-w-[120px] inline-block align-bottom text-[10px]">' + propsStr + '</span>';
        }

        var unnecessaryBadge = '';
        if (node.unnecessaryRenders > 0) {
            unnecessaryBadge = '<span class="rerender-badge-unnecessary">' + node.unnecessaryRenders + ' wasted</span>';
        }

        var html = '<div class="component-node" data-comp-id="' + nodeId + '" style="padding-left: ' + Math.min(depth * 12, 60) + 'px;">';
        html += '<div class="flex items-center gap-1 py-0.5 hover:bg-gray-700/30 rounded px-1 cursor-pointer comp-toggle" data-target="' + nodeId + '">';
        if (hasChildren) {
            html += '<i class="fas fa-chevron-' + (isExpanded ? 'down' : 'right') + ' text-gray-500 text-[10px] w-3 comp-chevron"></i>';
        } else {
            html += '<span class="w-3"></span>';
        }
        html += '<span class="component-name">&lt;' + node.name + '&gt;</span>';
        html += propsHtml;
        html += '<span class="ml-auto flex items-center gap-1">';
        html += unnecessaryBadge;
        if (node.renderCount > 0) html += '<span class="' + renderBadgeClass + '">' + node.renderCount + 'x</span>';
        html += '</span></div>';

        if (hasChildren) {
            html += '<div class="comp-children ' + (isExpanded ? '' : 'hidden') + '" data-comp-children="' + nodeId + '">';
            for (var i = 0; i < node.children.length; i++) {
                html += this.renderComponentNode(node.children[i], depth + 1);
            }
            html += '</div>';
        }
        html += '</div>';
        return html;
    }

    _getRenderSeverity(count) {
        if (count <= 5) return 'low';
        if (count <= 15) return 'medium';
        if (count <= 30) return 'high';
        return 'critical';
    }

    _getSeverityBadgeClass(severity) {
        return 'rerender-badge-' + severity;
    }

    attachListeners() {
        this.container.querySelectorAll('.comp-toggle').forEach(function (toggle) {
            toggle.addEventListener('click', function (e) {
                var targetId = e.currentTarget.dataset.target;
                var container = e.currentTarget.closest('.tab-content') || document;
                var children = container.querySelector('[data-comp-children="' + targetId + '"]');
                var chevron = e.currentTarget.querySelector('.comp-chevron');
                if (children) {
                    children.classList.toggle('hidden');
                    if (chevron) {
                        chevron.classList.toggle('fa-chevron-right');
                        chevron.classList.toggle('fa-chevron-down');
                    }
                }
            });
        });
    }

    expandAll() {
        this.container.querySelectorAll('.comp-children').forEach(function (el) { el.classList.remove('hidden'); });
        this.container.querySelectorAll('.comp-chevron').forEach(function (el) {
            el.classList.remove('fa-chevron-right');
            el.classList.add('fa-chevron-down');
        });
    }
}


class AccessibilityPanel {
    constructor() {
        this.issuesContainer = document.getElementById('a11y-issues');
        this.contrastContainer = document.getElementById('a11y-contrast');
        this.screenReaderContainer = document.getElementById('a11y-screenreader');
        this.fixesContainer = document.getElementById('a11y-fixes');
    }

    update(a11yData) {
        if (!a11yData) return;
        this._updateScore(a11yData);
        this._updateSeverityCounts(a11yData.severityCounts);
        this._renderIssues(a11yData);
        this._renderContrast(a11yData.contrastFailures);
        this._renderScreenReader(a11yData.screenReaderOutput);
        this._renderFixes(a11yData.issues);
    }

    _updateScore(data) {
        var scoreEl = document.getElementById('a11y-score-value');
        var gradeEl = document.getElementById('a11y-score-grade');
        var ringEl = document.getElementById('a11y-score-ring');

        scoreEl.textContent = data.score;
        gradeEl.textContent = data.grade;

        var percentage = data.score / 100;
        var angle = percentage * 360;
        var color;
        if (data.score >= 90) color = '#4ade80';
        else if (data.score >= 70) color = '#facc15';
        else if (data.score >= 50) color = '#fb923c';
        else color = '#f87171';

        ringEl.style.background = 'conic-gradient(' + color + ' ' + angle + 'deg, rgba(55, 65, 81, 0.5) ' + angle + 'deg)';
        scoreEl.style.color = color;
    }

    _updateSeverityCounts(counts) {
        if (!counts) return;
        document.getElementById('a11y-critical').textContent = counts.critical || 0;
        document.getElementById('a11y-serious').textContent = counts.serious || 0;
        document.getElementById('a11y-moderate').textContent = counts.moderate || 0;
        document.getElementById('a11y-minor').textContent = counts.minor || 0;
    }

    _renderIssues(data) {
        var categories = data.issuesByCategory;
        if (!categories || Object.keys(categories).length === 0) {
            this.issuesContainer.innerHTML = '<div class="text-green-400 text-center py-4 text-xs">No WCAG violations found</div>';
            document.getElementById('a11y-total-issues').textContent = '';
            return;
        }

        document.getElementById('a11y-total-issues').textContent = data.totalIssues + ' issues';

        var html = '';
        var categoryKeys = Object.keys(categories);
        for (var c = 0; c < categoryKeys.length; c++) {
            var cat = categoryKeys[c];
            var issues = categories[cat];
            var catId = 'a11y-cat-' + cat.replace(/\s/g, '-').toLowerCase();

            html += '<div class="a11y-category-group">';
            html += '<div class="flex items-center justify-between py-1 px-2 bg-gray-800/50 rounded-lg cursor-pointer a11y-cat-toggle" data-cat="' + catId + '">';
            html += '<div class="flex items-center gap-1.5">';
            html += '<i class="fas fa-chevron-right text-gray-500 text-[10px] a11y-cat-chevron"></i>';
            html += '<span class="text-xs font-medium text-gray-300">' + cat + '</span>';
            html += '</div>';
            html += '<span class="text-[10px] font-semibold text-gray-400">' + issues.length + '</span>';
            html += '</div>';

            html += '<div class="a11y-cat-items hidden pl-2 mt-1 space-y-1" data-cat-items="' + catId + '">';
            for (var i = 0; i < issues.length; i++) {
                var issue = issues[i];
                var severityColors = {
                    critical: 'border-red-500 bg-red-500/10',
                    serious: 'border-orange-500 bg-orange-500/10',
                    moderate: 'border-yellow-500 bg-yellow-500/10',
                    minor: 'border-blue-400 bg-blue-400/10'
                };
                var severityIcons = {
                    critical: 'fa-circle-xmark text-red-400',
                    serious: 'fa-triangle-exclamation text-orange-400',
                    moderate: 'fa-circle-exclamation text-yellow-400',
                    minor: 'fa-circle-info text-blue-400'
                };

                html += '<div class="border-l-2 ' + (severityColors[issue.severity] || '') + ' rounded-r-lg p-1.5">';
                html += '<div class="flex items-start gap-1.5">';
                html += '<i class="fas ' + (severityIcons[issue.severity] || '') + ' text-[10px] mt-0.5"></i>';
                html += '<div class="flex-1 min-w-0">';
                html += '<div class="text-[11px] text-gray-200">' + issue.message + '</div>';
                html += '<div class="text-[10px] text-gray-500 mt-0.5 font-mono truncate">' + issue.element + '</div>';
                html += '</div>';
                html += '</div></div>';
            }
            html += '</div></div>';
        }

        this.issuesContainer.innerHTML = html;
        this._attachCategoryListeners();
    }

    _attachCategoryListeners() {
        this.issuesContainer.querySelectorAll('.a11y-cat-toggle').forEach(function (toggle) {
            toggle.addEventListener('click', function (e) {
                var catId = e.currentTarget.dataset.cat;
                var items = document.querySelector('[data-cat-items="' + catId + '"]');
                var chevron = e.currentTarget.querySelector('.a11y-cat-chevron');
                if (items) {
                    items.classList.toggle('hidden');
                    if (chevron) {
                        chevron.classList.toggle('fa-chevron-right');
                        chevron.classList.toggle('fa-chevron-down');
                    }
                }
            });
        });
    }

    _renderContrast(failures) {
        if (!failures || failures.length === 0) {
            this.contrastContainer.innerHTML = '<div class="text-green-400 text-center py-2 text-xs">All contrast ratios pass AA</div>';
            document.getElementById('a11y-contrast-count').textContent = '';
            return;
        }

        var aaFails = failures.filter(function (f) { return !f.passAA; });
        document.getElementById('a11y-contrast-count').textContent = aaFails.length + ' AA fails';

        var html = '';
        for (var i = 0; i < failures.length; i++) {
            var f = failures[i];
            var statusClass = !f.passAA ? 'contrast-fail' : 'contrast-warn';
            var statusText = !f.passAA ? 'Fail AA' : 'Pass AA';

            html += '<div class="contrast-row ' + statusClass + '">';
            html += '<div class="flex items-center gap-2">';
            html += '<div class="contrast-swatch-pair">';
            html += '<div class="contrast-swatch" style="background:' + f.foreground + ';" title="' + f.foreground + '"></div>';
            html += '<div class="contrast-swatch" style="background:' + f.background + ';" title="' + f.background + '"></div>';
            html += '</div>';
            html += '<div class="flex-1 min-w-0">';
            html += '<div class="text-[11px] text-gray-200 truncate">' + (f.text || '') + '</div>';
            html += '<div class="text-[10px] text-gray-500 font-mono">' + f.ratio + ':1 (needs ' + f.requiredAA + ':1)</div>';
            html += '</div>';
            html += '<span class="contrast-status-badge ' + statusClass + '">' + statusText + '</span>';
            html += '</div></div>';
        }

        this.contrastContainer.innerHTML = html;
    }

    _renderScreenReader(output) {
        if (!output || output.length === 0) {
            this.screenReaderContainer.innerHTML = '<div class="text-gray-500 text-center py-2">No readable content</div>';
            return;
        }

        var html = '';
        for (var i = 0; i < output.length; i++) {
            var entry = output[i];
            var roleClass = 'sr-role-default';
            if (entry.landmark) roleClass = 'sr-role-landmark';
            else if (entry.level) roleClass = 'sr-role-heading';
            else if (entry.role === 'link' || entry.role === 'button') roleClass = 'sr-role-interactive';

            html += '<div class="sr-entry">';
            if (entry.landmark) {
                html += '<span class="sr-landmark">' + entry.landmark + '</span>';
            }
            html += '<span class="sr-role ' + roleClass + '">' + entry.role;
            if (entry.level) html += ' ' + entry.level;
            html += '</span> ';
            html += '<span class="sr-name">' + this._escapeHtml(entry.name) + '</span>';
            html += '</div>';
        }

        this.screenReaderContainer.innerHTML = html;
    }

    _renderFixes(issues) {
        if (!issues || issues.length === 0) {
            this.fixesContainer.innerHTML = '<div class="text-green-400 text-center py-2 text-xs">No fixes needed</div>';
            return;
        }

        var fixableIssues = issues.filter(function (i) { return i.fix; });
        var severityOrder = { critical: 0, serious: 1, moderate: 2, minor: 3 };
        fixableIssues.sort(function (a, b) {
            return (severityOrder[a.severity] || 3) - (severityOrder[b.severity] || 3);
        });

        var html = '';
        var shown = Math.min(fixableIssues.length, 10);
        for (var i = 0; i < shown; i++) {
            var issue = fixableIssues[i];
            var fix = issue.fix;
            var severityColor = {
                critical: 'text-red-400',
                serious: 'text-orange-400',
                moderate: 'text-yellow-400',
                minor: 'text-blue-400'
            };

            html += '<div class="fix-card">';
            html += '<div class="flex items-start gap-1.5 mb-1.5">';
            html += '<span class="' + (severityColor[issue.severity] || '') + ' text-[10px] font-semibold uppercase">' + issue.severity + '</span>';
            html += '<span class="text-[11px] text-gray-300">' + fix.description + '</span>';
            html += '</div>';

            html += '<div class="fix-diff">';
            html += '<div class="fix-before"><span class="fix-label">Before:</span> ' + this._escapeHtml(fix.before) + '</div>';
            html += '<div class="fix-after"><span class="fix-label">After:</span> ' + this._escapeHtml(fix.after) + '</div>';
            html += '</div>';

            html += '<button class="fix-copy-btn" data-fix="' + this._escapeAttr(fix.after) + '">Copy Fix</button>';
            html += '</div>';
        }

        if (fixableIssues.length > shown) {
            html += '<div class="text-gray-500 text-center text-[10px] py-1">+' + (fixableIssues.length - shown) + ' more fixes</div>';
        }

        this.fixesContainer.innerHTML = html;
        this._attachCopyListeners();
    }

    _attachCopyListeners() {
        this.fixesContainer.querySelectorAll('.fix-copy-btn').forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                var text = e.currentTarget.dataset.fix;
                navigator.clipboard.writeText(text).then(function () {
                    e.currentTarget.textContent = 'Copied';
                    setTimeout(function () { e.currentTarget.textContent = 'Copy Fix'; }, 1500);
                });
            });
        });
    }

    _escapeHtml(str) {
        if (!str) return '';
        return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    _escapeAttr(str) {
        if (!str) return '';
        return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
}


class PopupController {
    constructor() {
        this.treeVisualizer = new DOMTreeVisualizer(document.getElementById('dom-tree'));
        this.componentVisualizer = new ComponentTreeVisualizer(document.getElementById('component-tree'));
        this.accessibilityPanel = new AccessibilityPanel();
        this.pollInterval = null;
        this.activeTab = 'performance';
        this.init();
    }

    async init() {
        this.setupTabs();
        await this.requestMetrics();
        this.startPolling();
        this.attachEventListeners();
    }

    setupTabs() {
        var self = this;
        var tabBtns = document.querySelectorAll('.tab-btn');
        tabBtns.forEach(function (btn) {
            btn.addEventListener('click', function () {
                var tabName = btn.dataset.tab;
                self.switchTab(tabName);
            });
        });
    }

    switchTab(tabName) {
        this.activeTab = tabName;

        document.querySelectorAll('.tab-btn').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });

        document.querySelectorAll('.tab-content').forEach(function (content) {
            var isTarget = content.id === 'tab-' + tabName;
            content.classList.toggle('active', isTarget);
        });
    }

    attachEventListeners() {
        var self = this;
        var expandAll = document.getElementById('expand-all');
        if (expandAll) expandAll.addEventListener('click', function () { self.treeVisualizer.expandAll(); });

        var expandComps = document.getElementById('expand-components');
        if (expandComps) expandComps.addEventListener('click', function () { self.componentVisualizer.expandAll(); });
    }

    async requestMetrics() {
        try {
            var tabs = await chrome.tabs.query({ active: true, currentWindow: true });
            var tab = tabs[0];
            if (!tab || !tab.id || (tab.url && tab.url.startsWith('chrome://'))) {
                this.showError('Cannot inspect this page');
                return;
            }

            var response = await chrome.tabs.sendMessage(tab.id, { type: 'GET_METRICS' });
            if (response && response.success) {
                this.updateUI(response.data);
            }
        } catch (error) {
            this.showError('Content script not loaded');
        }
    }

    updateUI(metrics) {
        if (metrics.error) {
            this.showError(metrics.error);
            return;
        }

        document.getElementById('dom-depth').textContent = (metrics.dom && metrics.dom.depth) || '-';
        document.getElementById('rerender-count').textContent = (metrics.dom && metrics.dom.reRenderCount) || '0';
        document.getElementById('heavy-nodes').textContent = (metrics.dom && metrics.dom.heavyNodeCount) || '0';
        document.getElementById('memory-usage').textContent = (metrics.memory && metrics.memory.usage && metrics.memory.usage.used) || '-';
        document.getElementById('fps-value').textContent = (metrics.performance && metrics.performance.fps) || '-';
        document.getElementById('total-elements').textContent = (metrics.dom && metrics.dom.totalElements) || '-';

        this.updateFrameworkBadge(metrics.framework);
        this.updateComponentTree(metrics.components);
        this.updateReRenderHotspots(metrics.components);

        var totalComponents = (metrics.components && metrics.components.totalTrackedComponents) || 0;
        document.getElementById('total-components').textContent = totalComponents > 0 ? totalComponents : '-';

        if (metrics.dom && metrics.dom.tree) {
            this.treeVisualizer.render(metrics.dom.tree);
        }

        this.renderSuggestions(metrics.suggestions || []);

        if (metrics.accessibility) {
            this.accessibilityPanel.update(metrics.accessibility);
        }
    }

    updateFrameworkBadge(framework) {
        var badge = document.getElementById('framework-badge');
        var nameEl = document.getElementById('framework-name');
        var versionEl = document.getElementById('framework-version');
        var iconEl = document.getElementById('framework-icon');

        if (!framework || !framework.detected) {
            badge.classList.add('hidden');
            return;
        }

        badge.classList.remove('hidden');

        var frameworkStyles = {
            'React': { bg: 'bg-cyan-500/20', text: 'text-cyan-400', icon: 'fa-atom' },
            'Vue': { bg: 'bg-emerald-500/20', text: 'text-emerald-400', icon: 'fa-vuejs' },
            'Angular': { bg: 'bg-red-500/20', text: 'text-red-400', icon: 'fa-angular' },
            'Svelte': { bg: 'bg-orange-500/20', text: 'text-orange-400', icon: 'fa-fire' }
        };

        var style = frameworkStyles[framework.name] || frameworkStyles['React'];
        badge.className = 'framework-badge flex items-center gap-1 px-2 py-0.5 ' + style.bg + ' ' + style.text + ' rounded-full';

        var isBrand = (framework.name === 'Vue' || framework.name === 'Angular');
        iconEl.className = (isBrand ? 'fab' : 'fas') + ' ' + style.icon + ' text-[10px]';

        nameEl.textContent = framework.name;
        versionEl.textContent = framework.version ? 'v' + framework.version : '';
    }

    updateComponentTree(components) {
        var section = document.getElementById('component-tree-section');
        var totalEl = document.getElementById('component-render-total');

        if (!components || !components.componentTree) {
            section.classList.add('hidden');
            return;
        }

        section.classList.remove('hidden');
        totalEl.textContent = components.totalRenders > 0 ? components.totalRenders + ' total renders' : '';
        this.componentVisualizer.render(components.componentTree);
    }

    updateReRenderHotspots(components) {
        var section = document.getElementById('rerender-hotspots-section');
        var container = document.getElementById('rerender-hotspots');
        var unnecessaryCountEl = document.getElementById('unnecessary-render-count');

        if (!components || !components.hotspots || components.hotspots.length === 0) {
            section.classList.add('hidden');
            return;
        }

        section.classList.remove('hidden');
        unnecessaryCountEl.textContent = components.totalUnnecessaryRenders > 0
            ? components.totalUnnecessaryRenders + ' unnecessary'
            : '';

        var maxCount = Math.max.apply(null, components.hotspots.map(function (h) { return h.renderCount; }));

        container.innerHTML = components.hotspots.map(function (hotspot) {
            var severity;
            if (hotspot.renderCount <= 5) severity = 'low';
            else if (hotspot.renderCount <= 15) severity = 'medium';
            else if (hotspot.renderCount <= 30) severity = 'high';
            else severity = 'critical';

            var barWidth = Math.min((hotspot.renderCount / maxCount) * 100, 100);
            var hasUnnecessary = hotspot.unnecessaryRenders > 0;

            var html = '<div class="hotspot-row ' + severity + '">';
            html += '<div class="flex items-center justify-between mb-1">';
            html += '<span class="text-xs font-medium text-gray-200 truncate max-w-[200px]">' + hotspot.name + '</span>';
            html += '<div class="flex items-center gap-1.5">';
            if (hasUnnecessary) html += '<span class="hotspot-unnecessary">' + hotspot.unnecessaryRenders + ' wasted</span>';
            html += '<span class="hotspot-count">' + hotspot.renderCount + 'x</span>';
            html += '</div></div>';
            html += '<div class="hotspot-bar-track"><div class="hotspot-bar-fill hotspot-bar-' + severity + '" style="width: ' + barWidth + '%"></div></div>';
            html += '</div>';
            return html;
        }).join('');
    }

    renderSuggestions(suggestions) {
        var container = document.getElementById('suggestions');
        if (!suggestions.length) {
            container.innerHTML = '<div class="text-gray-500 text-center py-2 text-xs">No issues found</div>';
            return;
        }

        container.innerHTML = suggestions.map(function (s) {
            var colors = {
                critical: 'border-red-500 bg-red-500/10',
                high: 'border-orange-500 bg-orange-500/10',
                medium: 'border-blue-500 bg-blue-500/10',
                info: 'border-green-500 bg-green-500/10'
            };
            var icons = {
                critical: 'fa-exclamation-circle text-red-400',
                high: 'fa-exclamation-triangle text-orange-400',
                medium: 'fa-info-circle text-blue-400',
                info: 'fa-check-circle text-green-400'
            };

            var html = '<div class="border-l-2 ' + (colors[s.priority] || '') + ' rounded-r-lg p-2">';
            html += '<div class="flex items-start gap-2">';
            html += '<i class="fas ' + (icons[s.priority] || '') + ' mt-0.5 text-xs"></i>';
            html += '<div class="flex-1 min-w-0">';
            html += '<div class="text-xs font-medium text-gray-200">' + s.category + '</div>';
            html += '<div class="text-[11px] text-gray-400 mt-0.5">' + s.message + '</div>';
            html += '<div class="text-[10px] text-indigo-400 mt-1">' + s.fix + '</div>';
            html += '</div></div></div>';
            return html;
        }).join('');
    }

    showError(message) {
        document.getElementById('status-badge').innerHTML = '<span class="w-1.5 h-1.5 bg-red-400 rounded-full"></span> Error';
        document.getElementById('status-badge').className = 'flex items-center gap-1.5 px-2 py-1 bg-red-500/20 text-red-400 rounded-full text-xs font-medium';
    }

    startPolling() {
        var self = this;
        this.pollInterval = setInterval(function () { self.requestMetrics(); }, 2000);
    }

    destroy() {
        if (this.pollInterval) {
            clearInterval(this.pollInterval);
        }
    }
}

var popup = new PopupController();
window.addEventListener('unload', function () { popup.destroy(); });
