class DOMAnalyzer {
    constructor() {
        this.reRenderCount = 0;
        this.mutationObserver = null;
        this.heavyNodeThreshold = 1000;
        this.textContentThreshold = 5000;
        this.listenerThreshold = 20;
        this.domTree = null;
        this.lastUpdateTime = Date.now();
    }

    calculateDOMDepth() {
        const getDepth = (element, currentDepth = 0) => {
            if (!element || !element.children || element.children.length === 0) {
                return currentDepth;
            }

            let maxChildDepth = currentDepth;
            for (const child of element.children) {
                const childDepth = getDepth(child, currentDepth + 1);
                maxChildDepth = Math.max(maxChildDepth, childDepth);
            }
            return maxChildDepth;
        };

        return getDepth(document.body, 1);
    }

    detectHeavyNodes(threshold = this.heavyNodeThreshold) {
        const heavyNodes = [];
        const walker = document.createTreeWalker(
            document.body,
            NodeFilter.SHOW_ELEMENT,
            null,
            false
        );

        let node;
        while ((node = walker.nextNode())) {
            const childCount = node.children.length;
            const textLength = node.textContent?.length || 0;

            if (childCount >= threshold || textLength >= this.textContentThreshold) {
                heavyNodes.push({
                    path: this.getElementPath(node),
                    tagName: node.tagName.toLowerCase(),
                    childCount,
                    textLength,
                    reason: childCount >= threshold ? 'excessive-children' : 'large-text-content'
                });
            }

            if (heavyNodes.length >= 50) break;
        }

        return heavyNodes;
    }

    trackReRenders() {
        if (this.mutationObserver) {
            this.mutationObserver.disconnect();
        }

        this.mutationObserver = new MutationObserver((mutations) => {
            const significantMutations = mutations.filter(m => {
                if (m.target.closest?.('[data-dom-inspector]')) return false;
                return true;
            });

            if (significantMutations.length > 0) {
                this.reRenderCount += significantMutations.length;
            }
        });

        this.mutationObserver.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            characterData: true
        });
    }

    detectMemoryLeaks() {
        const leaks = {
            detachedNodes: [],
            excessiveListeners: [],
            totalIssues: 0
        };

        const allElements = document.querySelectorAll('*');
        for (const el of allElements) {
            const listenerAttrs = [
                'onclick', 'onmouseover', 'onmouseout', 'onmousedown', 'onmouseup',
                'onkeydown', 'onkeyup', 'onkeypress', 'onfocus', 'onblur',
                'onchange', 'onsubmit', 'onload', 'onerror', 'onscroll'
            ];

            let listenerCount = 0;
            for (const attr of listenerAttrs) {
                if (el[attr] || el.getAttribute(attr)) {
                    listenerCount++;
                }
            }

            if (el.dataset && Object.keys(el.dataset).length > this.listenerThreshold) {
                listenerCount += Object.keys(el.dataset).length;
            }

            if (listenerCount >= this.listenerThreshold) {
                leaks.excessiveListeners.push({
                    path: this.getElementPath(el),
                    tagName: el.tagName.toLowerCase(),
                    estimatedListeners: listenerCount
                });
                leaks.totalIssues++;
            }

            if (leaks.excessiveListeners.length >= 20) break;
        }

        return leaks;
    }

    getElementPath(element) {
        if (!element || element === document.body) {
            return 'body';
        }

        const path = [];
        let current = element;

        while (current && current !== document.body && current !== document.documentElement) {
            let selector = current.tagName.toLowerCase();

            if (current.id) {
                selector += `#${current.id}`;
            } else if (current.className && typeof current.className === 'string') {
                const classes = current.className.trim().split(/\s+/).slice(0, 2);
                if (classes.length > 0 && classes[0]) {
                    selector += `.${classes.join('.')}`;
                }
            }

            path.unshift(selector);
            current = current.parentElement;

            if (path.length >= 5) break;
        }

        return 'body > ' + path.join(' > ');
    }

    buildDOMTree(element = document.body, depth = 0, maxDepth = 10) {
        if (!element || depth > maxDepth) {
            return null;
        }

        const node = {
            tagName: element.tagName?.toLowerCase() || 'unknown',
            id: element.id || null,
            className: typeof element.className === 'string'
                ? element.className.split(' ').slice(0, 2).join(' ')
                : null,
            childCount: element.children?.length || 0,
            depth: depth,
            children: []
        };

        const maxChildren = depth < 3 ? 10 : 5;
        const children = Array.from(element.children || []).slice(0, maxChildren);

        for (const child of children) {
            const childNode = this.buildDOMTree(child, depth + 1, maxDepth);
            if (childNode) {
                node.children.push(childNode);
            }
        }

        if (element.children?.length > maxChildren) {
            node.hasMore = element.children.length - maxChildren;
        }

        return node;
    }

    generateSuggestions() {
        const suggestions = [];
        const depth = this.calculateDOMDepth();
        const heavyNodes = this.detectHeavyNodes();
        const memoryLeaks = this.detectMemoryLeaks();

        if (depth > 20) {
            suggestions.push({
                priority: 'critical',
                category: 'DOM Structure',
                message: `DOM depth of ${depth} is excessive. Consider flattening your component hierarchy.`,
                impact: 'High re-render costs and slow style calculations',
                fix: 'Use fragments, remove unnecessary wrapper divs, implement windowing for long lists'
            });
        } else if (depth > 15) {
            suggestions.push({
                priority: 'high',
                category: 'DOM Structure',
                message: `DOM depth of ${depth} is above recommended threshold.`,
                impact: 'Increased layout and paint times',
                fix: 'Review component nesting, consider using CSS Grid/Flexbox to reduce wrappers'
            });
        } else if (depth > 10) {
            suggestions.push({
                priority: 'medium',
                category: 'DOM Structure',
                message: `DOM depth of ${depth} is moderate but could be optimized.`,
                impact: 'Minor performance impact on complex pages',
                fix: 'Audit deeply nested components during refactoring'
            });
        }

        if (heavyNodes.length > 0) {
            const worstNode = heavyNodes[0];
            suggestions.push({
                priority: worstNode.childCount > 2000 ? 'critical' : 'high',
                category: 'Heavy Nodes',
                message: `Found ${heavyNodes.length} heavy node(s). Worst: ${worstNode.tagName} with ${worstNode.childCount} children.`,
                impact: 'Slow DOM updates and memory pressure',
                fix: 'Implement virtual scrolling (react-window, vue-virtual-scroller) or pagination'
            });
        }

        if (this.reRenderCount > 100) {
            suggestions.push({
                priority: 'critical',
                category: 'Re-renders',
                message: `${this.reRenderCount} DOM mutations detected. Possible render loop or excessive updates.`,
                impact: 'Battery drain, high CPU usage, janky UI',
                fix: 'Use React.memo, useMemo, useCallback, or Vue computed properties. Debounce rapid updates.'
            });
        } else if (this.reRenderCount > 50) {
            suggestions.push({
                priority: 'high',
                category: 'Re-renders',
                message: `${this.reRenderCount} DOM mutations detected in session.`,
                impact: 'Increased CPU and battery usage',
                fix: 'Profile with React DevTools/Vue DevTools to identify unnecessary re-renders'
            });
        }

        if (memoryLeaks.totalIssues > 0) {
            suggestions.push({
                priority: 'high',
                category: 'Memory',
                message: `Found ${memoryLeaks.excessiveListeners.length} element(s) with excessive event listeners.`,
                impact: 'Memory leaks and degraded performance over time',
                fix: 'Use event delegation, clean up listeners in useEffect/unmount, avoid inline handlers'
            });
        }

        if (suggestions.length === 0) {
            suggestions.push({
                priority: 'info',
                category: 'Status',
                message: 'No major performance issues detected!',
                impact: 'N/A',
                fix: 'Continue following best practices'
            });
        }

        return suggestions;
    }

    getMetrics() {
        return {
            domDepth: this.calculateDOMDepth(),
            reRenderCount: this.reRenderCount,
            heavyNodes: this.detectHeavyNodes(),
            memoryLeaks: this.detectMemoryLeaks(),
            suggestions: this.generateSuggestions(),
            domTree: this.buildDOMTree(document.body, 0, 8),
            totalElements: document.querySelectorAll('*').length,
            timestamp: Date.now()
        };
    }

    resetReRenderCount() {
        this.reRenderCount = 0;
    }

    destroy() {
        if (this.mutationObserver) {
            this.mutationObserver.disconnect();
            this.mutationObserver = null;
        }
    }
}

if (typeof window !== 'undefined') {
    window.DOMAnalyzer = DOMAnalyzer;
}
