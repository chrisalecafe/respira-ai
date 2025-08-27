const SELECTORS = [
    // WhatsApp Web
    '[role="region"] [data-id*="message-"], div.message-in, div.message-out',
    // Slack
    '[data-qa="message_content"], .c-virtual_list__item',
    // Google Chat
    'div[aria-label="Mensajes"] div[role="listitem"]',
    // Teams
    'div[data-tid="messageContent"]',
    // ChatGPT (UI puede cambiar, usamos varios fallback)
    // Turnos de conversación y bloques de mensaje visibles:
    'main [data-message-author-role]',
    'main [data-testid^="conversation-turn"]',
    'main .prose',                    // contenido renderizado (markdown)
    'main article',                   // algunos builds envuelven cada turno en <article>
    '#__next main [role="presentation"] [data-message-author-role]',
    // Gmail – cuerpo del mensaje abierto (lectura)
    'div[aria-label="Message Body"]',
    // Gmail – fallback de cuerpo renderizado
    'div.a3s',
    // Gmail Chat dentro de Gmail (similar a Chat)
    'div[aria-label="Mensajes en Chat"] div[role="listitem"]',
    'div[aria-label="Mensajes"] div[role="listitem"]'
];

function isEditable(node) {
    return !!node.closest?.('input, textarea, [contenteditable="true"]');
}
function extractText(node) {
    if (isEditable(node)) return null;
    const text = node.innerText || node.textContent || "";
    const clean = text.replace(/\s+/g, " ").trim();
    return clean || null;
}

async function analyzeNode(node) {
    console.log("analyzeNode", node);
    const text = extractText(node);
    if (!text) return;
    chrome.runtime.sendMessage({ type: "ANALYZE_TEXT", text }, (res) => {
        if (!res || res.error) return;
        renderBadge(node, res);
    });
}

const mo = new MutationObserver(muts => {
    for (const m of muts) {
        m.addedNodes.forEach(n => {
            if (!(n instanceof HTMLElement)) return;
            if (SELECTORS.some(sel => n.matches?.(sel))) analyzeNode(n);
            n.querySelectorAll?.(SELECTORS.join(",")).forEach(analyzeNode);
        });
    }
});
async function analyzeWholePage() {
    // Obtiene sólo texto visible del body (sin inputs/editores)
    const text = document.body?.innerText?.replace(/\s+/g, " ").trim() || "";
    if (!text || text.length < 20) {
        showPageOverlay({ error: "Nada que analizar en la página." });
        return;
    }
    chrome.runtime.sendMessage({ type: "ANALYZE_PAGE", text }, (res) => {
        if (!res || res.error) {
            showPageOverlay({ error: res?.error || "Error desconocido" });
            return;
        }
        showPageOverlay(res);
    });
}

mo.observe(document.documentElement, { childList: true, subtree: true });
document.querySelectorAll(SELECTORS.join(",")).forEach(analyzeNode);
window.analyzeWholePage = analyzeWholePage;
// Inicializar FAB si está disponible
if (typeof window.initFAB === "function") {
    window.initFAB();
} else if (typeof initFAB === "function") {
    initFAB();
}