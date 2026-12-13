import { publicAppUrl } from "./config";

/** Activity metering for usage billing. No ads. */
export function monetizeSnippet(site: string): string {
  const id = JSON.stringify(site);
  const endpoint = JSON.stringify(`${publicAppUrl()}/api/monetize`);
  return `<!-- PageBuilder activity metering (views, no ads) -->
<script>
(function(){
  try {
    navigator.sendBeacon(${endpoint}, new Blob([JSON.stringify({
      site: ${id},
      kind: "impression",
      path: location.pathname.slice(0, 180),
      t: Date.now()
    })], { type: "application/json" }));
  } catch (e) {}
})();
</script>`;
}
