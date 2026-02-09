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
        const nodeId = `node-${depth}-${node.tagName}-${Math.random().toString(36).substr(2, 9)}`;
        const isExpanded = this.expandedNodes.has(nodeId) || depth < 2;

        let label = `<span class="text-indigo-400">${node.tagName}</span>`;
        if (node.id) label += `<span class="text-yellow-400">#${node.id}</span>`;
        if (node.className) label += `<span class="text-cyan-400">.${node.className.split(' ')[0]}</span>`;

        let html = `
      <div class="tree-node pl-${Math.min(depth * 2, 8)} border-l-2 ${borderColor}" data-node-id="${nodeId}">
        <div class="flex items-center gap-1 py-0.5 hover:bg-gray-700/30 rounded px-1 cursor-pointer node-toggle" data-target="${nodeId}">
          ${hasChildren ? `<i class="fas fa-chevron-${isExpanded ? 'down' : 'right'} text-gray-500 text-[10px] w-3 chevron"></i>` : '<span class="w-3"></span>'}
          ${label}
          ${node.childCount > 0 ? `<span class="text-gray-500 ml-1">(${node.childCount})</span>` : ''}
          <span class="${depthColor} ml-auto text-[10px]">d:${depth}</span>
        </div>
    `;

        if (hasChildren) {
            html += `<div class="children ${isExpanded ? '' : 'hidden'}" data-children="${nodeId}">`;
            for (const child of node.children) {
                html += this.renderNode(child, depth + 1);
            }
            if (node.hasMore) {
                html += `<div class="pl-4 text-gray-500 text-[10px] py-0.5">... +${node.hasMore} more</div>`;
            }
            html += '</div>';
        }

        html += '</div>';
        return html;
    }

    attachListeners() {
        this.container.querySelectorAll('.node-toggle').forEach(toggle => {
            toggle.addEventListener('click', (e) => {
                const targetId = e.currentTarget.dataset.target;
                const children = this.container.querySelector(`[data-children="${targetId}"]`);
                const chevron = e.currentTarget.querySelector('.chevron');

                if (children) {
                    children.classList.toggle('hidden');
                    if (chevron) {
                        chevron.classList.toggle('fa-chevron-right');
                        chevron.classList.toggle('fa-chevron-down');
                    }

                    if (children.classList.contains('hidden')) {
                        this.expandedNodes.delete(targetId);
                    } else {
                        this.expandedNodes.add(targetId);
                    }
                }
            });
        });
    }

    expandAll() {
        this.container.querySelectorAll('.children').forEach(el => {
            el.classList.remove('hidden');
        });
        this.container.querySelectorAll('.chevron').forEach(el => {
            el.classList.remove('fa-chevron-right');
            el.classList.add('fa-chevron-down');
        });
    }
}

class PopupController {
    constructor() {
        this.treeVisualizer = new DOMTreeVisualizer(document.getElementById('dom-tree'));
        this.pollInterval = null;
        this.init();
    }

    async init() {
        await this.requestMetrics();
        this.startPolling();
        this.attachEventListeners();
    }

    attachEventListeners() {
        document.getElementById('expand-all')?.addEventListener('click', () => {
            this.treeVisualizer.expandAll();
        });
    }

    async requestMetrics() {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (!tab?.id || tab.url?.startsWith('chrome://')) {
                this.showError('Cannot inspect this page');
                return;
            }

            const response = await chrome.tabs.sendMessage(tab.id, { type: 'GET_METRICS' });
            if (response?.success) {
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

        document.getElementById('dom-depth').textContent = metrics.dom?.depth || '-';
        document.getElementById('rerender-count').textContent = metrics.dom?.reRenderCount || '0';
        document.getElementById('heavy-nodes').textContent = metrics.dom?.heavyNodeCount || '0';
        document.getElementById('memory-usage').textContent = metrics.memory?.usage?.used || '-';
        document.getElementById('fps-value').textContent = metrics.performance?.fps || '-';
        document.getElementById('total-elements').textContent = metrics.dom?.totalElements || '-';

        if (metrics.dom?.tree) {
            this.treeVisualizer.render(metrics.dom.tree);
        }

        this.renderSuggestions(metrics.suggestions || []);
    }

    renderSuggestions(suggestions) {
        const container = document.getElementById('suggestions');
        if (!suggestions.length) {
            container.innerHTML = '<div class="text-gray-500 text-center py-2 text-xs">No issues found</div>';
            return;
        }

        container.innerHTML = suggestions.map(s => {
            const colors = {
                critical: 'border-red-500 bg-red-500/10',
                high: 'border-orange-500 bg-orange-500/10',
                medium: 'border-blue-500 bg-blue-500/10',
                info: 'border-green-500 bg-green-500/10'
            };
            const icons = {
                critical: 'fa-exclamation-circle text-red-400',
                high: 'fa-exclamation-triangle text-orange-400',
                medium: 'fa-info-circle text-blue-400',
                info: 'fa-check-circle text-green-400'
            };

            return `
        <div class="border-l-2 ${colors[s.priority]} rounded-r-lg p-2">
          <div class="flex items-start gap-2">
            <i class="fas ${icons[s.priority]} mt-0.5 text-xs"></i>
            <div class="flex-1 min-w-0">
              <div class="text-xs font-medium text-gray-200">${s.category}</div>
              <div class="text-[11px] text-gray-400 mt-0.5">${s.message}</div>
              <div class="text-[10px] text-indigo-400 mt-1">${s.fix}</div>
            </div>
          </div>
        </div>
      `;
        }).join('');
    }

    showError(message) {
        document.getElementById('status-badge').innerHTML = `
      <span class="w-1.5 h-1.5 bg-red-400 rounded-full"></span>
      Error
    `;
        document.getElementById('status-badge').className = 'flex items-center gap-1.5 px-2 py-1 bg-red-500/20 text-red-400 rounded-full text-xs font-medium';
    }

    startPolling() {
        this.pollInterval = setInterval(() => this.requestMetrics(), 2000);
    }

    destroy() {
        if (this.pollInterval) {
            clearInterval(this.pollInterval);
        }
    }
}

const popup = new PopupController();
window.addEventListener('unload', () => popup.destroy());
