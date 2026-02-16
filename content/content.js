(function () {
    'use strict';

    if (window.__smartDomInspectorInitialized) return;
    window.__smartDomInspectorInitialized = true;

    let domAnalyzer = null;
    let performanceTracker = null;
    let frameworkDetector = null;
    let componentAnalyzer = null;
    let accessibilityAnalyzer = null;

    function initialize() {
        try {
            domAnalyzer = new DOMAnalyzer();
            performanceTracker = new PerformanceTracker();
            frameworkDetector = new FrameworkDetector();
            componentAnalyzer = new ComponentAnalyzer();
            accessibilityAnalyzer = new AccessibilityAnalyzer();

            domAnalyzer.trackReRenders();
            performanceTracker.start();
        } catch (error) {
            console.error('[Smart DOM Inspector] Init error:', error);
        }
    }

    async function getMetrics() {
        if (!domAnalyzer || !performanceTracker) {
            initialize();
        }

        try {
            const domMetrics = domAnalyzer.getMetrics();
            const perfMetrics = performanceTracker.getFormattedMetrics();

            let frameworkInfo = { name: 'None Detected', version: null, confidence: 0, detected: false };
            let componentMetrics = {
                componentTree: null,
                hotspots: [],
                totalTrackedComponents: 0,
                totalRenders: 0,
                totalUnnecessaryRenders: 0
            };

            if (frameworkDetector) {
                try {
                    const detection = await frameworkDetector.detect();
                    frameworkInfo = {
                        name: detection.detected ? detection.name : 'None Detected',
                        version: detection.version,
                        confidence: detection.confidence,
                        detected: detection.detected
                    };

                    if (detection.detected && componentAnalyzer) {
                        componentAnalyzer.setFrameworkData(detection);
                        componentMetrics = componentAnalyzer.getMetrics();
                    }
                } catch (e) {
                    console.error('[Smart DOM Inspector] Framework detection error:', e);
                }
            }

            let a11yMetrics = null;
            if (accessibilityAnalyzer) {
                try {
                    a11yMetrics = accessibilityAnalyzer.analyze();
                } catch (e) {
                    console.error('[Smart DOM Inspector] Accessibility analysis error:', e);
                }
            }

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
                framework: frameworkInfo,
                components: componentMetrics,
                accessibility: a11yMetrics,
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
        if (componentAnalyzer) {
            componentAnalyzer.reset();
        }
    }

    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === 'GET_METRICS') {
            getMetrics().then(metrics => {
                sendResponse({ success: true, data: metrics });
            }).catch(err => {
                sendResponse({ success: false, error: err.message });
            });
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
        if (componentAnalyzer) componentAnalyzer.destroy();
        accessibilityAnalyzer = null;
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize);
    } else {
        initialize();
    }
})();
