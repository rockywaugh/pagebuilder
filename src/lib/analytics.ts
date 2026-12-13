import { publicAppUrl } from "./config";

/** Cookieless first-party analytics. Events land in /api/track. */
export function analyticsSnippet(site: string): string {
  const id = JSON.stringify(site);
  const endpoint = JSON.stringify(`${publicAppUrl()}/api/track`);
  return `<script>
(function(){
  var site = ${id};
  var endpoint = ${endpoint};
  window.__pagebuilder = window.__pagebuilder || { site: site, events: [] };
  function track(event, meta){
    var payload = {
      site: site,
      event: event,
      path: location.pathname.slice(0, 180),
      referrer: document.referrer ? document.referrer.slice(0, 180) : "",
      meta: meta || {},
      t: Date.now()
    };
    window.__pagebuilder.events.push(payload);
    try { navigator.sendBeacon(endpoint, new Blob([JSON.stringify(payload)], { type: "application/json" })); } catch (e) {}
  }
  track("page_view");
  document.addEventListener("click", function(e){
    var node = e.target && e.target.closest ? e.target.closest("a,button") : null;
    if (node) track("click", { text: (node.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 80) });
  }, true);
})();
</script>`;
}
