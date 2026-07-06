package previewdata

import "fmt"

const dataTokenInjectScript = `<script>
(function(){
  var pid = %q;
  var initialToken = %q;
  window.__LUCKABLE_PROJECT_ID = pid;
  window.__KANDEV_DESIGN_PROJECT_ID = pid;
  function setToken(t){
    if (!t) return;
    try { window.__LUCKABLE_DATA_TOKEN = t; } catch(e){}
    try { window.__DOABLE_DATA_TOKEN = t; } catch(e){}
  }
  if (initialToken) setToken(initialToken);
  window.__LUCKABLE_REFRESH_DATA_TOKEN = function(){
    return fetch("/__luckable/data/token", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ projectId: pid })
    })
      .then(function(r){ return r.ok ? r.json() : null; })
      .then(function(d){
        if (d && d.token) { setToken(d.token); return d.token; }
        return initialToken || "";
      })
      .catch(function(){ return initialToken || ""; });
  };
  if (!initialToken) window.__LUCKABLE_REFRESH_DATA_TOKEN();
})();
</script>`

// InjectHTMLScript returns a script snippet that seeds preview data globals.
func InjectHTMLScript(projectID, token string) string {
	return fmt.Sprintf(dataTokenInjectScript, projectID, token)
}
