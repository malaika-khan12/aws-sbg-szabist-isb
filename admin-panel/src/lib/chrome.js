/** Tints the phone browser's status bar and toolbar to match the page, so no white bands show above or below it. */
export function setBrowserChrome(color) {
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
  meta.content = color;
}
