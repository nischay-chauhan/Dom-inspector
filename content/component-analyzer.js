class ComponentAnalyzer {
    constructor() {
        this.framework = null;
        this.lastTree = null;
        this.lastRenderCounts = {};
    }

    setFrameworkData(detection) {
        this.framework = detection;
        if (detection && detection.componentTree) {
            this.lastTree = detection.componentTree;
        }
        if (detection && detection.renderCounts) {
            this.lastRenderCounts = detection.renderCounts;
        }
    }

    buildComponentTree() {
        if (!this.framework || !this.framework.detected) {
            return null;
        }

        if (this.lastTree && this.lastTree.type === 'component') {
            return this.lastTree;
        }

        if (this.lastTree && this.lastTree.type === 'wrapper' && this.lastTree.children && this.lastTree.children.length > 0) {
            return {
                name: this.framework.name + ' App',
                type: 'component',
                depth: 0,
                renderCount: 0,
                unnecessaryRenders: 0,
                props: [],
                children: this.lastTree.children
            };
        }

        return this._buildDOMFallbackTree();
    }

    _buildDOMFallbackTree() {
        if (!this.framework) return null;

        const name = this.framework.name;
        const rootNode = {
            name: name + ' App',
            type: 'component',
            depth: 0,
            renderCount: 0,
            unnecessaryRenders: 0,
            props: [],
            children: [],
            fallback: true
        };

        if (name === 'React') {
            this._scanReactDOMNodes(rootNode);
        } else if (name === 'Vue') {
            this._scanVueDOMNodes(rootNode);
        } else if (name === 'Angular') {
            this._scanAngularDOMNodes(rootNode);
        } else if (name === 'Svelte') {
            this._scanSvelteDOMNodes(rootNode);
        }

        return rootNode;
    }

    _scanReactDOMNodes(rootNode) {
        const candidates = document.querySelectorAll('#root, #__next, #app');
        for (const el of candidates) {
            const keys = Object.keys(el);
            const hasFiber = keys.some(k => k.startsWith('__reactFiber$') || k.startsWith('__reactContainer$'));
            if (hasFiber) {
                rootNode.children.push({
                    name: 'Root',
                    type: 'component',
                    depth: 1,
                    renderCount: 0,
                    unnecessaryRenders: 0,
                    props: [],
                    children: []
                });
                break;
            }
        }
    }

    _scanVueDOMNodes(rootNode) {
        const vueEls = document.querySelectorAll('[data-v-app]');
        for (const el of vueEls) {
            rootNode.children.push({
                name: el.tagName.toLowerCase(),
                type: 'component',
                depth: 1,
                renderCount: 0,
                unnecessaryRenders: 0,
                props: [],
                children: []
            });
        }
    }

    _scanAngularDOMNodes(rootNode) {
        const ngRoot = document.querySelector('app-root');
        if (ngRoot) {
            const children = [];
            for (const child of ngRoot.children) {
                const tag = child.tagName.toLowerCase();
                if (tag.startsWith('app-') || tag.includes('-')) {
                    children.push({
                        name: tag,
                        type: 'component',
                        depth: 2,
                        renderCount: 0,
                        unnecessaryRenders: 0,
                        props: [],
                        children: []
                    });
                }
            }
            rootNode.children.push({
                name: 'AppRoot',
                type: 'component',
                depth: 1,
                renderCount: 0,
                unnecessaryRenders: 0,
                props: [],
                children: children
            });
        }
    }

    _scanSvelteDOMNodes(rootNode) {
        const svelteEls = document.querySelectorAll('[class*="svelte-"]');
        const seen = new Set();
        for (const el of svelteEls) {
            const classes = el.className.split(' ');
            for (const cls of classes) {
                if (cls.startsWith('svelte-') && !seen.has(cls)) {
                    seen.add(cls);
                    rootNode.children.push({
                        name: 'Component-' + cls.replace('svelte-', ''),
                        type: 'component',
                        depth: 1,
                        renderCount: 0,
                        unnecessaryRenders: 0,
                        props: [],
                        children: []
                    });
                    if (rootNode.children.length >= 30) break;
                }
            }
            if (rootNode.children.length >= 30) break;
        }
    }

    getReRenderHotspots(limit) {
        limit = limit || 20;
        const hotspots = [];
        const counts = this.lastRenderCounts || {};

        for (const name of Object.keys(counts)) {
            hotspots.push({
                name: name,
                renderCount: counts[name],
                unnecessaryRenders: 0
            });
        }

        hotspots.sort(function (a, b) { return b.renderCount - a.renderCount; });
        return hotspots.slice(0, limit);
    }

    getMetrics() {
        var tree = this.buildComponentTree();
        var hotspots = this.getReRenderHotspots();
        var totalRenders = 0;
        var counts = this.lastRenderCounts || {};
        var keys = Object.keys(counts);
        for (var i = 0; i < keys.length; i++) {
            totalRenders += counts[keys[i]];
        }

        return {
            componentTree: tree,
            hotspots: hotspots,
            totalTrackedComponents: keys.length,
            totalRenders: totalRenders,
            totalUnnecessaryRenders: 0
        };
    }

    reset() {
        this.lastRenderCounts = {};
        this.lastTree = null;
    }

    destroy() {
        this.reset();
    }
}

if (typeof window !== 'undefined') {
    window.ComponentAnalyzer = ComponentAnalyzer;
}
