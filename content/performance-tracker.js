class PerformanceTracker {
    constructor() {
        this.fps = 0;
        this.frameCount = 0;
        this.lastFpsUpdate = performance.now();
        this.isTracking = false;
        this.rafId = null;
        this.intervalId = null;

        this.metrics = {
            fps: 0,
            memory: {
                usedJSHeapSize: 0,
                totalJSHeapSize: 0,
                jsHeapSizeLimit: 0,
                usedPercentage: 0
            },
            paint: {
                firstPaint: 0,
                firstContentfulPaint: 0,
                largestContentfulPaint: 0
            },
            longTasks: []
        };
    }

    trackFPS() {
        const measureFrame = (timestamp) => {
            this.frameCount++;

            const elapsed = timestamp - this.lastFpsUpdate;
            if (elapsed >= 1000) {
                this.metrics.fps = Math.round((this.frameCount * 1000) / elapsed);
                this.frameCount = 0;
                this.lastFpsUpdate = timestamp;
            }

            if (this.isTracking) {
                this.rafId = requestAnimationFrame(measureFrame);
            }
        };

        this.rafId = requestAnimationFrame(measureFrame);
    }

    getMemoryUsage() {
        if (performance.memory) {
            const memory = performance.memory;
            this.metrics.memory = {
                usedJSHeapSize: memory.usedJSHeapSize,
                totalJSHeapSize: memory.totalJSHeapSize,
                jsHeapSizeLimit: memory.jsHeapSizeLimit,
                usedPercentage: Math.round((memory.usedJSHeapSize / memory.jsHeapSizeLimit) * 100)
            };
        }
        return this.metrics.memory;
    }

    trackPaintTimes() {
        try {
            const paintEntries = performance.getEntriesByType('paint');
            for (const entry of paintEntries) {
                if (entry.name === 'first-paint') {
                    this.metrics.paint.firstPaint = Math.round(entry.startTime);
                } else if (entry.name === 'first-contentful-paint') {
                    this.metrics.paint.firstContentfulPaint = Math.round(entry.startTime);
                }
            }
        } catch (e) { }

        try {
            const lcpObserver = new PerformanceObserver((entryList) => {
                const entries = entryList.getEntries();
                const lastEntry = entries[entries.length - 1];
                if (lastEntry) {
                    this.metrics.paint.largestContentfulPaint = Math.round(lastEntry.startTime);
                }
            });
            lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
        } catch (e) { }

        try {
            const longTaskObserver = new PerformanceObserver((entryList) => {
                for (const entry of entryList.getEntries()) {
                    this.metrics.longTasks.push({
                        duration: Math.round(entry.duration),
                        startTime: Math.round(entry.startTime),
                        name: entry.name
                    });
                    if (this.metrics.longTasks.length > 10) {
                        this.metrics.longTasks.shift();
                    }
                }
            });
            longTaskObserver.observe({ type: 'longtask', buffered: true });
        } catch (e) { }
    }

    formatBytes(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    getFormattedMetrics() {
        this.getMemoryUsage();

        return {
            fps: this.metrics.fps,
            memory: {
                used: this.formatBytes(this.metrics.memory.usedJSHeapSize),
                total: this.formatBytes(this.metrics.memory.totalJSHeapSize),
                limit: this.formatBytes(this.metrics.memory.jsHeapSizeLimit),
                percentage: this.metrics.memory.usedPercentage
            },
            paint: {
                firstPaint: this.metrics.paint.firstPaint + 'ms',
                firstContentfulPaint: this.metrics.paint.firstContentfulPaint + 'ms',
                largestContentfulPaint: this.metrics.paint.largestContentfulPaint + 'ms'
            },
            longTaskCount: this.metrics.longTasks.length,
            longTasks: this.metrics.longTasks
        };
    }

    start() {
        if (this.isTracking) return;

        this.isTracking = true;
        this.trackFPS();
        this.trackPaintTimes();

        this.intervalId = setInterval(() => {
            this.getMemoryUsage();
        }, 1000);
    }

    stop() {
        this.isTracking = false;

        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }

        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
    }

    getRawMetrics() {
        this.getMemoryUsage();
        return { ...this.metrics };
    }
}

if (typeof window !== 'undefined') {
    window.PerformanceTracker = PerformanceTracker;
}
