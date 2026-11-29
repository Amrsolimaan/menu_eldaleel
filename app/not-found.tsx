import MenuApp from './menu-app';

/**
 * Every path other than `/` is a menu URL to the static shell (plan §2.7):
 * `/<slug>`, `/<slug>/item/<id>`, `/<slug>/c/<id>`, `/<slug>~<draft>`. Next
 * renders this file for them (unmatched routes in `next dev`, and the
 * exported 404.html), so it mounts the same client app as `/`: the router
 * and the loader decide, and an invalid path or a missing pointer shows the
 * not-found system screen from inside MenuApp.
 */
export default function NotFound() {
  return <MenuApp />;
}
