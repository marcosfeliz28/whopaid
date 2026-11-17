# Proceso de decisión por rondas

| Ronda | Quién | Qué recibe | Qué entrega |
|---|---|---|---|
| 1 | **ChatGPT** | `RONDA_1_PARA_CHATGPT.md` | Decisiones, eliminaciones, propuesta unificada y preguntas abiertas |
| 2 | **DeepSeek, Gemini y Claude** (por separado) | La respuesta de ChatGPT + este prompt de Ronda 2 | Voto en cada pregunta abierta, objeciones y 1 mejora |
| 3 | **Claude** (o ChatGPT) | Los 3 votos | Recuento por mayoría → plan final → producción |

## Prompt de Ronda 2 (pegar junto con la respuesta de ChatGPT)
```
Eres uno de los tres jueces de la Ronda 2 de una campaña viral ("El Faro", 100.000 seguidores).
Abajo está la propuesta unificada de ChatGPT. Responde en español con este formato:
1. Para cada pregunta abierta (sección E): tu voto + 1 línea de motivo.
2. ¿Con qué decisiones de la sección B NO estás de acuerdo? (máx. 3, con alternativa).
3. ¿Qué idea eliminarías todavía? (máx. 2).
4. Una sola mejora que haría el proyecto más viral.
5. Puntuación de la propuesta unificada del 1 al 10.
No repitas el documento; sé breve y decidido.
```
Regla de desempate: si hay empate, decide la opción más fácil de producir y más honesta.
