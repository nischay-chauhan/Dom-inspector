# Smart DOM Inspector

A Chrome Extension for real-time DOM analysis, performance tracking, and memory leak detection.

## Features

- Real-time DOM depth visualization with color-coded tree
- Re-render detection using MutationObserver
- Heavy node detection (>1000 children or >5KB text content)
- Memory leak detection (excessive event listeners)
- Performance suggestions with priority badges
- FPS and memory monitoring
- Dark mode TailwindCSS UI

## Installation

1. Clone or download this repository
2. Install dependencies:
   ```bash
   npm install
   npm run build
   ```
3. Open Chrome and navigate to `chrome://extensions`
4. Enable "Developer mode" (top right)
5. Click "Load unpacked" and select the `smart-dom-inspector` folder

## Development

```bash
npm run dev    # Watch mode for CSS changes
npm run build  # Build production CSS
```

## Usage

1. Navigate to any website
2. Click the extension icon in the toolbar
3. View real-time DOM metrics and performance suggestions

## Tech Stack

- Manifest V3
- TailwindCSS
- MutationObserver API
- Performance Observer API
- Chrome Extension APIs

## License

MIT
