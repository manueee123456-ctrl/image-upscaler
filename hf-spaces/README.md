# Pixcale su Hugging Face (gratis, ZeroGPU)

Tre Space pronti, uno per modello:

| Cartella | Modello | Per cosa |
|---|---|---|
| `pixcale-plus` | Real-ESRGAN x4plus + GFPGAN | Dettagli nitidi, volti |
| `pixcale-diffuser` | SDXL-Turbo img2img | Texture realistiche, foto rovinate |
| `pixcale-general` | realesr-general-x4v3 | Veloce, disegni e foto buone |

## Come pubblicarli (una volta sola)

1. Crea un account gratis su https://huggingface.co/join e verifica l'email.
   Nota: gli Space ZeroGPU gratis richiedono account verificato da almeno 30 giorni,
   massimo 2 Space per account gratuito. La quota GPU gratis è per account
   (5 minuti/giorno), non per Space: tre Space non la triplicano.
2. Vai su https://huggingface.co/new-space, nome `pixcale-plus`,
   SDK **Gradio**, hardware **ZeroGPU**, crea lo Space.
3. Nello Space: **Files → Add file → Upload files**, carica `app.py`,
   `requirements.txt` e `README.md` dalla cartella `pixcale-plus`.
4. Aspetta la build (qualche minuto): lo Space è online e usabile dal browser.
5. Ripeti per gli altri (max 2 con account gratis: consigliati Plus e Diffuser).

Ogni Space espone anche un'API Gradio (`/gradio_api/call/upscale`)
utilizzabile da Pixcale come motore remoto.
