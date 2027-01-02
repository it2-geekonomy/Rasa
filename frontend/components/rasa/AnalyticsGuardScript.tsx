import Script from "next/script";

const GA4_ID =
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ||
  process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID ||
  "G-J45QZQLTGL";

/**
 * Runs before GTM/gtag. Blocks any analytics hit for /admin (public site only in GA4).
 */
export function AnalyticsGuardScript() {
  const inline = `
(function () {
  var GA_ID = ${JSON.stringify(GA4_ID)};
  var disableKey = "ga-disable-" + GA_ID;

  function onAdminPath() {
    try {
      return typeof location !== "undefined" && location.pathname.indexOf("/admin") === 0;
    } catch (e) {
      return false;
    }
  }

  function payloadAdminPath(payload) {
    if (!payload || typeof payload !== "object") return false;
    var p = payload;
    if (typeof p.page_path === "string" && p.page_path.indexOf("/admin") === 0) return true;
    if (typeof p.page_location === "string") {
      try {
        var u = new URL(p.page_location, location.origin);
        if (u.pathname.indexOf("/admin") === 0) return true;
      } catch (e) {}
    }
    return false;
  }

  function syncMute() {
    window[disableKey] = onAdminPath();
  }

  window.dataLayer = window.dataLayer || [];
  if (!window.dataLayer.__rasaGuard) {
    var native = window.dataLayer.push.bind(window.dataLayer);
    window.dataLayer.push = function () {
      syncMute();
      if (onAdminPath()) return 0;
      for (var i = 0; i < arguments.length; i++) {
        if (payloadAdminPath(arguments[i])) return 0;
      }
      return native.apply(window.dataLayer, arguments);
    };
    window.dataLayer.__rasaGuard = true;
  }

  syncMute();

  var wrap = function (orig) {
    return function () {
      var r = orig.apply(this, arguments);
      syncMute();
      return r;
    };
  };
  try {
    history.pushState = wrap(history.pushState);
    history.replaceState = wrap(history.replaceState);
    window.addEventListener("popstate", syncMute);
  } catch (e) {}

  function gtagGuard() {
    if (typeof window.gtag !== "function" || window.gtag.__rasaGuard) return;
    var nativeGtag = window.gtag;
    window.gtag = function () {
      syncMute();
      if (onAdminPath()) return;
      if (arguments[0] === "event" && arguments[2] && payloadAdminPath(arguments[2])) return;
      if (arguments[0] === "config" && onAdminPath()) return;
      return nativeGtag.apply(this, arguments);
    };
    window.gtag.__rasaGuard = true;
  }
  gtagGuard();
  window.setInterval(gtagGuard, 500);
})();
`;

  return (
    <Script
      id="rasa-analytics-guard"
      strategy="beforeInteractive"
      dangerouslySetInnerHTML={{ __html: inline }}
    />
  );
}