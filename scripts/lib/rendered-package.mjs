// Rendered measurements from the example pages a package ships, for a system
// whose documentation site cannot be opened (METHODOLOGY section 5).
import { join, sep } from 'node:path';

export const TARGETS = {
  button: { page: 'example/component/button/index.html', selector: 'button.fr-btn', label: 'Button: primer ejemplo' },
  'text-input': { page: 'example/component/input/index.html', selector: 'input.fr-input', label: 'Input: primer ejemplo' },
  link: { page: 'example/component/link/index.html', selector: 'a.fr-link', label: 'Link: primer ejemplo' },
  checkbox: { page: 'example/component/checkbox/index.html', selector: 'input[type=checkbox]', label: 'Checkbox: primer ejemplo' },
  tabs: { page: 'example/component/tab/index.html', selector: '[role=tab]', label: 'Tabs: primer ejemplo, pestaña seleccionada' },
};

export const stableUrl = (name, version, page) => `npm:${name}@${version}/${page}`;

/** Maps a request path to a file under `root`, or null if it would leave it. */
export function resolveInside(root, requestPath) {
  const path = decodeURIComponent(requestPath.split('?')[0]);
  if (path.split(/[/\\]/).includes('..')) return null;
  const file = join(root, path);
  return file.startsWith(root + sep) ? file : null;
}
