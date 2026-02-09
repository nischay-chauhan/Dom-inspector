(function () {
    'use strict';

    if (window.__smartDomInspectorInitialized) return;
    window.__smartDomInspectorInitialized = true;

    let domAnalyzer = null;
    let performanceTracker = null;

    function initialize() {
        try {
            domAnalyzer = new DOMAnalyzer();
            performanceTracker = new PerformanceTracker();

            domAnalyzer.trackReRenders();
            performanceTracker.start();
        } catch (error) {
            console.error('[Smart DOM Inspector] Init error:', error);
        }
    }

    function getMetrics() {
        if (!domAnalyzer || !performanceTracker) {
            initialize();
        }

        try {
            const domMetrics = domAnalyzer.getMetrics();
            const perfMetrics = performanceTracker.getFormattedMetrics();

            return {
                dom: {
                    depth: domMetrics.domDepth,
                    reRenderCount: domMetrics.reRenderCount,
                    heavyNodes: domMetrics.heavyNodes,
                    heavyNodeCount: domMetrics.heavyNodes.length,
                    totalElements: domMetrics.totalElements,
                    tree: domMetrics.domTree
                },
                memory: {
                    leaks: domMetrics.memoryLeaks,
                    issueCount: domMetrics.memoryLeaks.totalIssues,
                    usage: perfMetrics.memory
                },
                performance: {
                    fps: perfMetrics.fps,
                    paint: perfMetrics.paint,
                    longTaskCount: perfMetrics.longTaskCount,
                    longTasks: perfMetrics.longTasks
                },
                suggestions: domMetrics.suggestions,
                timestamp: Date.now(),
                url: window.location.href
            };
        } catch (error) {
            return { error: error.message, timestamp: Date.now() };
        }
    }

    function resetMetrics() {
        if (domAnalyzer) {
            domAnalyzer.resetReRenderCount();
        }
    }

    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === 'GET_METRICS') {
            const metrics = getMetrics();
            sendResponse({ success: true, data: metrics });
            return true;
        }

        if (message.type === 'RESET_METRICS') {
            resetMetrics();
            sendResponse({ success: true });
            return true;
        }

        if (message.type === 'PING') {
            sendResponse({ success: true, initialized: !!domAnalyzer });
            return true;
        }
    });

    window.addEventListener('beforeunload', () => {
        if (domAnalyzer) domAnalyzer.destroy();
        if (performanceTracker) performanceTracker.stop();
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize);
    } else {
        initialize();
    }
})();
