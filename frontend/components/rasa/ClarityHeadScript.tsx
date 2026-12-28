const CLARITY_ID = "zquxwx24df";

/**
 * Microsoft Clarity, rendered inline in <head>.
 * Like GA4, it only runs on the public site: /admin is never recorded.
 */
export function ClarityHeadScript() {
  const inline = `
(function () {
  var loaded = false;
  var started = false;
  var stopped = false;

  function onAdminPath() {
    return location.pathname.indexOf("/admin") === 0;
  }

  function stop() {
    if (window.clarity && window.clarity.v) {
      started = true;
      stopped = true;
      window.clarity("stop");
    } else if (started) {
      stopped = true;
    }
  }

  function load() {
    loaded = true;

    // Clarity restarts itself after client-side navigations and idle time,
    // so stop it again whenever it comes back on /admin.
    var clarity;
    Object.defineProperty(window, "clarity", {
      configurable: true,
      enumerable: true,
      get: function () { return clarity; },
      set: function (next) {
        clarity = next;
        Promise.resolve().then(function () {
          if (clarity && clarity.v) started = true;
          if (onAdminPath()) stop();
        });
      }
    });

    (function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
    })(window, document, "clarity", "script", ${JSON.stringify(CLARITY_ID)});
  }

  function sync() {
    if (onAdminPath()) {
      if (loaded) stop();
    } else if (!loaded) {
      load();
    } else if (stopped) {
      stopped = false;
      if (!window.clarity.v) window.clarity("start");
    }
  }

  function wrap(orig) {
    return function () {
      var result = orig.apply(this, arguments);
      sync();
      return result;
    };
  }

  history.pushState = wrap(history.pushState);
  history.replaceState = wrap(history.replaceState);
  window.addEventListener("popstate", sync);
  sync();
})();
`;

  return (
    <script
      id="microsoft-clarity"
      type="text/javascript"
      dangerouslySetInnerHTML={{ __html: inline }}
    />
  );
}
