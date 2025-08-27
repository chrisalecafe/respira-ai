export function anonymize(t = "") {
    return t
        .replace(/@\w+/g, "@usuario")
        .replace(/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, "mail@dominio")
        .replace(/\bhttps?:\/\/\S+/gi, "https://link")
        .replace(/\b\d{5,}\b/g, "####")
        .replace(/\b([A-ZÁÉÍÓÚÜÑ][a-záéíóúüñ]{2,})\b/g, "Nombre");
}
