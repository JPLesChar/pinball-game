# Neon Nights — Classic Pinball

A self-contained, installable pinball game that works offline after its first load.

## Play

Serve this folder over HTTP (service workers do not work from `file://`):

```sh
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000). Use <kbd>Space</kbd> to start and launch, the left/right arrow keys or <kbd>A</kbd>/<kbd>D</kbd> to flip, and the on-screen buttons on touch devices. Your high score is saved in this browser.

Use the browser's install option to add the PWA to your device. The app shell is cached for offline play after the first visit.
