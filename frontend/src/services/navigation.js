// Route changes without a page reload. A reload empties the store and signs the user out.
let navigateTo = null;

/** Connected to the router in main.jsx. */
export function connectNavigator(navigate) {
  navigateTo = navigate;
}

export function goTo(path, options) {
  if (navigateTo) navigateTo(path, options);
  else window.location.assign(path);
}
