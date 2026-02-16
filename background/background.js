chrome.runtime.onInstalled.addListener(() => {
    console.log('Smart DOM Inspector installed');
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'GET_TAB_INFO') {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            sendResponse({ tabId: tabs[0]?.id, url: tabs[0]?.url });
        });
        return true;
    }
});

chrome.action.onClicked.addListener((tab) => {
    if (tab.url?.startsWith('chrome://')) return;

    chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content/framework-detector.js', 'content/component-analyzer.js', 'content/dom-analyzer.js', 'content/performance-tracker.js', 'content/accessibility-analyzer.js', 'content/content.js']
    }).catch(() => { });
});
