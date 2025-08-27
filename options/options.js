const $ = id => document.getElementById(id);
chrome.storage.sync.get(["ibmApiKey", "ibmUrl", "geminiApiKey", "anon", "useCoach"], (v) => {
    $("ibmKey").value = v.ibmApiKey || "";
    $("ibmUrl").value = v.ibmUrl || "";
    $("gemKey").value = v.geminiApiKey || "";
    $("anon").checked = v.anon ?? true;
    $("coach").checked = v.useCoach ?? true;
});
$("save").addEventListener("click", () => {
    chrome.storage.sync.set({
        ibmApiKey: $("ibmKey").value.trim(),
        ibmUrl: $("ibmUrl").value.trim().replace(/\/+$/, ""),
        geminiApiKey: $("gemKey").value.trim(),
        anon: $("anon").checked,
        useCoach: $("coach").checked
    }, () => {
        $("status").textContent = "Guardado ✓";
        setTimeout(() => $("status").textContent = "", 1200);
    });
});
