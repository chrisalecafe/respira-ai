const $ = id => document.getElementById(id);
chrome.storage.sync.get(["enabled", "sensitivity"], ({ enabled = true, sensitivity = 50 }) => {
    $("enabled").checked = enabled;
    $("sensitivity").value = sensitivity;
});
$("enabled").addEventListener("change", async () => {
    await chrome.storage.sync.set({ enabled: $("enabled").checked });
    chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
        if (tabs[0]) chrome.tabs.reload(tabs[0].id);
    });
});
$("sensitivity").addEventListener("input", () => {
    chrome.storage.sync.set({ sensitivity: Number($("sensitivity").value) });
});
