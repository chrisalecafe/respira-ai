flowchart LR
  subgraph P[ Páginas soportadas ]
    W[WhatsApp Web]:::page
    S[Slack]:::page
    T[Teams (web)]:::page
    Gc[Google Chat]:::page
    Gm[Gmail (lectura)]:::page
    CGPT[ChatGPT]:::page
  end

  CS[Content Scripts\ncontent.js + ui.js]:::block
  SW[Service Worker (MV3)\nAnonimizar · Orquestar IA · Caché]:::block
  IBM[(IBM Watson NLU\n/v1/analyze)]:::service
  GEM[(Gemini API\n1.5-flash)]:::service
  POP[Popup]:::ui OPT[Options]:::ui
  SYNC[(chrome.storage.sync\nKeys + prefs)]:::store
  LOCAL[(chrome.storage.local\nCaché)]:::store
  WAR[[web_accessible_resources\ncontent/respiraIA.png]]:::asset

  P -->|DOM| CS
  CS -->|ANALYZE_TEXT / ANALYZE_PAGE| SW
  SW -->|sentiment+emotion| IBM
  SW -->|prompt coaching| GEM
  SW -->|score+emociones+reco| CS
  POP --> SYNC
  OPT --> SYNC
  SW --> SYNC
  SW --> LOCAL
  WAR --> CS

  classDef block fill:#fff,stroke:#222,stroke-width:1px
  classDef service fill:#f1f8ff,stroke:#1d4ed8,stroke-width:1px
  classDef store fill:#f8f9fa,stroke:#6c757d,stroke-width:1px
  classDef ui fill:#fff7e6,stroke:#f59f00,stroke-width:1px
  classDef page fill:#eef7f1,stroke:#2b8a3e,stroke-width:1px
  classDef asset fill:#fff,stroke:#adb5bd,stroke-dasharray:3 2
