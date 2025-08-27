export async function getCache(key) {
    const obj = await chrome.storage.local.get(key);
    return obj[key];
}
export async function setCache(key, value) {
    return chrome.storage.local.set({ [key]: value });
}
