class FrameworkDetector {
    constructor() {
        this.detectedFramework = null;
        this.detectionCache = null;
        this.cacheExpiry = 0;
        this.CACHE_DURATION = 5000;
        this._pageData = null;
        this._bridgeReady = false;
        this._injectBridge();
    }

    _injectBridge() {
        try {
            const script = document.createElement('script');
            script.setAttribute('data-dom-inspector', 'bridge');
            script.textContent = `
(function() {
    var CHANNEL = '__smart_dom_inspector__';

    function gatherFrameworkData() {
        var data = { react: null, vue: null, angular: null, svelte: null };

        try {
            var hook = window.__REACT_DEVTOOLS_GLOBAL_HOOK__;
            if (hook) {
                var version = null;
                if (hook.renderers && hook.renderers.size > 0) {
                    var renderer = hook.renderers.values().next().value;
                    if (renderer && renderer.version) version = renderer.version;
                }
                if (!version && window.React && window.React.version) {
                    version = window.React.version;
                }
                data.react = { found: true, version: version, hasDevTools: true };
            }
        } catch(e) {}

        try {
            if (window.__VUE__) {
                data.vue = { found: true, version: '3.x' };
            } else if (window.Vue && window.Vue.version) {
                data.vue = { found: true, version: window.Vue.version };
            }
        } catch(e) {}

        try {
            if (window.ng && typeof window.ng.getComponent === 'function') {
                data.angular = { found: true, version: null };
            }
            if (typeof window.getAllAngularRootElements === 'function') {
                data.angular = data.angular || { found: true, version: null };
            }
        } catch(e) {}

        return data;
    }

    function gatherComponentTree() {
        var tree = null;

        try {
            var hook = window.__REACT_DEVTOOLS_GLOBAL_HOOK__;
            if (hook && hook.getFiberRoots) {
                var roots = hook.getFiberRoots(1);
                if (roots && roots.size > 0) {
                    var fiberRoot = roots.values().next().value;
                    if (fiberRoot && fiberRoot.current) {
                        tree = walkFiber(fiberRoot.current, 0);
                    }
                }
            }

            if (!tree) {
                var candidates = ['root', '__next', 'app', '__nuxt'];
                for (var i = 0; i < candidates.length; i++) {
                    var el = document.getElementById(candidates[i]);
                    if (!el) continue;
                    var keys = Object.keys(el);
                    for (var k = 0; k < keys.length; k++) {
                        if (keys[k].indexOf('__reactFiber$') === 0 || keys[k].indexOf('__reactContainer$') === 0) {
                            var fiber = el[keys[k]];
                            tree = walkFiber(fiber, 0);
                            break;
                        }
                    }
                    if (tree) break;
                }
            }
        } catch(e) {}

        return tree;
    }

    function walkFiber(fiber, depth) {
        if (!fiber || depth > 12) return null;

        var name = getFiberName(fiber);
        var isComponent = name && (fiber.tag === 0 || fiber.tag === 1 || fiber.tag === 2 || fiber.tag === 11 || fiber.tag === 15);

        if (isComponent) {
            var node = {
                name: name,
                type: 'component',
                depth: depth,
                renderCount: 0,
                unnecessaryRenders: 0,
                hasStateChange: !!(fiber.memoizedState),
                props: extractProps(fiber.memoizedProps),
                children: []
            };

            var child = fiber.child;
            while (child) {
                var childNode = walkFiber(child, depth + 1);
                if (childNode) {
                    if (childNode.type === 'component') {
                        node.children.push(childNode);
                    } else if (childNode.children) {
                        for (var c = 0; c < childNode.children.length; c++) {
                            node.children.push(childNode.children[c]);
                        }
                    }
                }
                child = child.sibling;
            }
            return node;
        }

        var wrapper = { type: 'wrapper', children: [] };
        var child = fiber.child;
        while (child) {
            var childNode = walkFiber(child, depth);
            if (childNode) {
                if (childNode.type === 'component') {
                    wrapper.children.push(childNode);
                } else if (childNode.children) {
                    for (var c = 0; c < childNode.children.length; c++) {
                        wrapper.children.push(childNode.children[c]);
                    }
                }
            }
            child = child.sibling;
        }
        return wrapper;
    }

    function getFiberName(fiber) {
        if (!fiber || !fiber.type) return null;
        if (typeof fiber.type === 'string') return null;
        if (fiber.type.displayName) return fiber.type.displayName;
        if (fiber.type.name) return fiber.type.name;
        if (fiber.type.$$typeof) {
            var inner = fiber.type.type || fiber.type.render;
            if (inner) return inner.displayName || inner.name || null;
        }
        return null;
    }

    function extractProps(props) {
        if (!props) return [];
        var result = [];
        var skip = { children: 1, __self: 1, __source: 1, ref: 1, key: 1 };
        var keys = Object.keys(props);
        for (var i = 0; i < keys.length && result.length < 5; i++) {
            var key = keys[i];
            if (skip[key]) continue;
            var val = props[key];
            var display;
            if (typeof val === 'function') display = 'fn()';
            else if (typeof val === 'object' && val !== null) display = Array.isArray(val) ? '[' + val.length + ']' : '{...}';
            else if (typeof val === 'string' && val.length > 20) display = val.substring(0, 20) + '...';
            else display = String(val);
            result.push({ key: key, value: display });
        }
        return result;
    }

    function setupRenderTracking() {
        var hook = window.__REACT_DEVTOOLS_GLOBAL_HOOK__;
        if (!hook) return;

        var renderCounts = {};
        var previousProps = {};
        var origCommit = hook.onCommitFiberRoot;

        hook.onCommitFiberRoot = function(rendererID, fiberRoot) {
            if (origCommit) {
                try { origCommit.call(hook, rendererID, fiberRoot); } catch(e) {}
            }
            if (fiberRoot && fiberRoot.current) {
                trackRenders(fiberRoot.current, new Set());
            }
            window.__SDI_RENDER_COUNTS__ = renderCounts;
        };

        function trackRenders(fiber, visited) {
            if (!fiber || visited.has(fiber)) return;
            visited.add(fiber);
            var name = getFiberName(fiber);
            if (name && (fiber.tag === 0 || fiber.tag === 1 || fiber.tag === 2 || fiber.tag === 11 || fiber.tag === 15)) {
                renderCounts[name] = (renderCounts[name] || 0) + 1;
            }
            if (fiber.child) trackRenders(fiber.child, visited);
            if (fiber.sibling) trackRenders(fiber.sibling, visited);
        }
    }

    function respond(requestId) {
        var frameworkData = gatherFrameworkData();
        var componentTree = gatherComponentTree();
        var renderCounts = window.__SDI_RENDER_COUNTS__ || {};

        if (componentTree && componentTree.type === 'component') {
            applyRenderCounts(componentTree, renderCounts);
        }

        var payload = {
            requestId: requestId,
            framework: frameworkData,
            componentTree: componentTree,
            renderCounts: renderCounts
        };

        document.dispatchEvent(new CustomEvent(CHANNEL + '_response', { detail: JSON.parse(JSON.stringify(payload)) }));
    }

    function applyRenderCounts(node, counts) {
        if (!node) return;
        if (node.name && counts[node.name]) {
            node.renderCount = counts[node.name];
        }
        if (node.children) {
            for (var i = 0; i < node.children.length; i++) {
                applyRenderCounts(node.children[i], counts);
            }
        }
    }

    setupRenderTracking();

    document.addEventListener(CHANNEL + '_request', function(e) {
        respond(e.detail ? e.detail.requestId : 0);
    });

    window.__SDI_BRIDGE_READY__ = true;
})();
`;
            (document.head || document.documentElement).appendChild(script);
            script.remove();
            this._bridgeReady = true;
        } catch (e) {
            this._bridgeReady = false;
        }
    }

    _queryBridge() {
        return new Promise((resolve) => {
            if (!this._bridgeReady) {
                resolve(null);
                return;
            }

            const requestId = Math.random().toString(36).substr(2);
            const CHANNEL = '__smart_dom_inspector__';
            let resolved = false;

            const handler = (e) => {
                if (e.detail && e.detail.requestId === requestId) {
                    resolved = true;
                    document.removeEventListener(CHANNEL + '_response', handler);
                    resolve(e.detail);
                }
            };

            document.addEventListener(CHANNEL + '_response', handler);
            document.dispatchEvent(new CustomEvent(CHANNEL + '_request', { detail: { requestId: requestId } }));

            setTimeout(() => {
                if (!resolved) {
                    document.removeEventListener(CHANNEL + '_response', handler);
                    resolve(null);
                }
            }, 500);
        });
    }

    async detect() {
        const now = Date.now();
        if (this.detectionCache && now < this.cacheExpiry) {
            return this.detectionCache;
        }

        const result = await this._runDetection();
        this.detectionCache = result;
        this.cacheExpiry = now + this.CACHE_DURATION;
        this.detectedFramework = result;
        return result;
    }

    async _runDetection() {
        const bridgeData = await this._queryBridge();
        const domSignals = this._scanDOMSignals();

        if (bridgeData && bridgeData.framework) {
            if (bridgeData.framework.react && bridgeData.framework.react.found) {
                return {
                    detected: true,
                    name: 'React',
                    version: bridgeData.framework.react.version,
                    confidence: 90,
                    hasDevTools: bridgeData.framework.react.hasDevTools || false,
                    componentTree: bridgeData.componentTree,
                    renderCounts: bridgeData.renderCounts || {}
                };
            }

            if (bridgeData.framework.vue && bridgeData.framework.vue.found) {
                return {
                    detected: true,
                    name: 'Vue',
                    version: bridgeData.framework.vue.version,
                    confidence: 90,
                    componentTree: bridgeData.componentTree,
                    renderCounts: bridgeData.renderCounts || {}
                };
            }

            if (bridgeData.framework.angular && bridgeData.framework.angular.found) {
                return {
                    detected: true,
                    name: 'Angular',
                    version: bridgeData.framework.angular.version,
                    confidence: 80,
                    componentTree: bridgeData.componentTree,
                    renderCounts: bridgeData.renderCounts || {}
                };
            }
        }

        if (domSignals.react) {
            return {
                detected: true,
                name: 'React',
                version: null,
                confidence: 60,
                componentTree: bridgeData ? bridgeData.componentTree : null,
                renderCounts: bridgeData ? (bridgeData.renderCounts || {}) : {}
            };
        }

        if (domSignals.vue) {
            return {
                detected: true,
                name: 'Vue',
                version: null,
                confidence: 50,
                componentTree: null,
                renderCounts: {}
            };
        }

        if (domSignals.angular) {
            return {
                detected: true,
                name: 'Angular',
                version: domSignals.angularVersion || null,
                confidence: 60,
                componentTree: null,
                renderCounts: {}
            };
        }

        if (domSignals.svelte) {
            return {
                detected: true,
                name: 'Svelte',
                version: null,
                confidence: 50,
                componentTree: null,
                renderCounts: {}
            };
        }

        return {
            detected: false,
            name: 'None',
            version: null,
            confidence: 0,
            componentTree: null,
            renderCounts: {}
        };
    }

    _scanDOMSignals() {
        const signals = {
            react: false,
            vue: false,
            angular: false,
            svelte: false,
            angularVersion: null
        };

        const rootCandidates = document.querySelectorAll('#root, #__next, #app, [data-reactroot]');
        for (const el of rootCandidates) {
            const keys = Object.keys(el);
            for (const key of keys) {
                if (key.startsWith('__reactFiber$') || key.startsWith('__reactContainer$') || key.startsWith('__reactInternalInstance$')) {
                    signals.react = true;
                    break;
                }
            }
            if (signals.react) break;

            if (el._reactRootContainer) {
                signals.react = true;
                break;
            }
        }

        if (!signals.react) {
            const sample = document.querySelectorAll('div, span, main, section, article');
            for (let i = 0; i < Math.min(sample.length, 50); i++) {
                const keys = Object.keys(sample[i]);
                for (const key of keys) {
                    if (key.startsWith('__reactFiber$') || key.startsWith('__reactInternalInstance$')) {
                        signals.react = true;
                        break;
                    }
                }
                if (signals.react) break;
            }
        }

        const vueAttrEls = document.querySelectorAll('[data-v-app], [data-v]');
        if (vueAttrEls.length > 0) {
            signals.vue = true;
        }

        if (!signals.vue) {
            const allEls = document.querySelectorAll('*');
            for (let i = 0; i < Math.min(allEls.length, 50); i++) {
                for (const attr of allEls[i].attributes) {
                    if (attr.name.startsWith('data-v-')) {
                        signals.vue = true;
                        break;
                    }
                }
                if (signals.vue) break;
            }
        }

        const ngRoot = document.querySelector('app-root, [ng-version]');
        if (ngRoot) {
            signals.angular = true;
            signals.angularVersion = ngRoot.getAttribute('ng-version');
        }
        if (!signals.angular) {
            const allEls = document.querySelectorAll('*');
            for (let i = 0; i < Math.min(allEls.length, 50); i++) {
                for (const attr of allEls[i].attributes) {
                    if (attr.name.startsWith('_ngcontent') || attr.name.startsWith('_nghost')) {
                        signals.angular = true;
                        break;
                    }
                }
                if (signals.angular) break;
            }
        }

        const svelteEls = document.querySelectorAll('[class*="svelte-"]');
        if (svelteEls.length > 0) {
            signals.svelte = true;
        }
        if (!signals.svelte && document.querySelector('#svelte, [data-sveltekit]')) {
            signals.svelte = true;
        }

        return signals;
    }

    async getFrameworkInfo() {
        const detection = await this.detect();
        return {
            name: detection.detected ? detection.name : 'None Detected',
            version: detection.version,
            confidence: detection.confidence,
            detected: detection.detected
        };
    }
}

if (typeof window !== 'undefined') {
    window.FrameworkDetector = FrameworkDetector;
}
