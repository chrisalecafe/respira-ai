function levelFromScore(score) {
    if (score <= -1) return "high-neg";
    if (score < -0.5) return "med-neg";
    if (score > 0.5) return "pos";
    return "neutral";
}

// The rest of your UI logic should be in a separate function, not inside levelFromScore.
// For example:

function injectFab() {
    // Evitar duplicados
    if (document.getElementById("respira-fab-host")) return;
    const host = document.createElement("div");
    host.style.position = "fixed";
    host.style.top = "32px";
    host.style.right = "52px";
    host.style.zIndex = "2147483647";
    host.style.pointerEvents = "none";
    host.setAttribute("id", "respira-fab-host");

    document.documentElement.appendChild(host);

    const root = host.attachShadow({ mode: "open" });
    const logoUrl = chrome.runtime.getURL("content/respiraIA.png");

    root.innerHTML = `
<style>
:host { all: initial; }
.fab {
    pointer-events: auto;
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 18px;
    border-radius: 999px;
    border: 1.5px solid #adb5bd;
    background: #111;
    color: #fff;
    font: 600 15px/1 system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif;
    box-shadow: 0 8px 32px rgba(0,0,0,.22);
    cursor: pointer;
    user-select: none;
    min-width: 160px;
}
.fab:hover {
    filter: brightness(1.08);
}
.logo {
    width: 32px;
    height: 32px;
    object-fit: contain;
    background: #fff;
    border-radius: 8px;
    margin-right: 8px;
    box-shadow: 0 2px 8px #0002;
}
.icon {
    width: 18px;
    height: 18px;
    display: inline-block;
    margin-left: 6px;
}
.label {
    white-space: nowrap;
    font-size: 15px;
}
.pulse {
    position: absolute;
    inset: -8px;
    border-radius: 999px;
    box-shadow: 0 0 0 0 rgba(32,201,151,.55);
    animation: pulse 2.2s infinite;
}
@keyframes pulse {
    0%   { box-shadow: 0 0 0 0 rgba(32,201,151,.55); }
    70%  { box-shadow: 0 0 0 16px rgba(32,201,151,0); }
    100% { box-shadow: 0 0 0 0 rgba(32,201,151,0); }
}
@media (max-width: 480px) {
    .label { display: none; }
    .fab { min-width: 0; padding: 10px; }
}
@media (prefers-contrast: more) {
    .fab { background:#000; color:#fff; border-color:#666; }
}
</style>
<button class="fab" aria-label="Analizar toda la página" title="Analizar toda la página">
    <span class="pulse" aria-hidden="true"></span>
    <img class="logo" src="${logoUrl}" alt="Respira IA" />
    <span class="label">Analizar página</span>
    <svg class="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M9 3v2h6V3h2v2h3v2h-3v6h3v2h-3v2h-2v-2H9v2H7v-2H4v-2h3V7H4V5h3V3h2zm0 4v6h6V7H9z" />
    </svg>
</button>
`;

    const btn = root.querySelector(".fab");
    btn.addEventListener("click", () => {
        // evita analizar mientras escribes
        if (document.activeElement?.isContentEditable || ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) {
            document.activeElement.blur();
        }
        if (window.analyzeWholePage) window.analyzeWholePage();
        else console.warn("[FAB] analyzeWholePage no está disponible aún.");
    });

    // --- Permitir mover y fijar el FAB ---
    let dragging = false, offsetX = 0, offsetY = 0;
    btn.addEventListener("pointerdown", (e) => {
        dragging = true;
        btn.setPointerCapture(e.pointerId);
        const rect = host.getBoundingClientRect();
        offsetX = e.clientX - rect.left;
        offsetY = e.clientY - rect.top;
    });
    btn.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        let x = e.clientX - offsetX;
        let y = e.clientY - offsetY;
        // Limitar dentro de la ventana
        x = Math.max(0, Math.min(window.innerWidth - host.offsetWidth, x));
        y = Math.max(0, Math.min(window.innerHeight - host.offsetHeight, y));
        host.style.left = x + "px";
        host.style.top = y + "px";
        host.style.right = "auto";
        host.style.bottom = "auto";
        host.style.transform = "none";
    });
    btn.addEventListener("pointerup", (e) => {
        if (!dragging) return;
        dragging = false;
        // Guardar posición en localStorage
        const pos = { left: host.style.left, top: host.style.top };
        try { localStorage.setItem("coach-fab-pos", JSON.stringify(pos)); } catch { }
    });

    // Restaurar posición guardada
    try {
        const pos = JSON.parse(localStorage.getItem("coach-fab-pos"));
        if (pos && pos.left && pos.top) {
            host.style.left = pos.left;
            host.style.top = pos.top;
            host.style.right = "auto";
            host.style.bottom = "auto";
            host.style.transform = "none";
        }
    } catch { }

    // --- Autorecuperación si el sitio elimina el FAB ---
    const ensureVisible = () => {
        const rect = host.getBoundingClientRect();
        const off = rect.bottom < 0 || rect.top > innerHeight || rect.right < 0 || rect.left > innerWidth;
        if (off || !document.body.contains(host)) {
            console.warn("[FAB] re-inyectando...");
            document.documentElement.appendChild(host);
            // Restaurar posición guardada o centrar
            try {
                const pos = JSON.parse(localStorage.getItem("coach-fab-pos"));
                if (pos && pos.left && pos.top) {
                    host.style.left = pos.left;
                    host.style.top = pos.top;
                    host.style.right = "auto";
                    host.style.bottom = "auto";
                    host.style.transform = "none";
                    return;
                }
            } catch { }
            host.style.left = "50%";
            host.style.top = "50%";
            host.style.right = "";
            host.style.transform = "translate(-50%, -50%)";
        }
    };
    setInterval(ensureVisible, 2000);

    // Call the function to inject the FAB
    // (Esto debe estar fuera de la función injectFab)
}

// Inyectar el FAB al cargar el archivo
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injectFab);
} else {
    injectFab();
}