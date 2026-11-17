# Encendemos el Faro 🗼 — estrategia de crecimiento (réplica del modelo "llenamos la nave")

## 1. Análisis de @llenamoslanave (118K seguidores con solo 3 posts y 0 seguidos)

| Palanca | Qué hicieron | Por qué funciona |
|---|---|---|
| **Meta colectiva numérica** | "Una nave. 100.000 cápsulas." | Da un objetivo claro y medible; la gente quiere ver si se cumple. |
| **Seguir = participar** | "Cada seguidor = 1 colono." | Convierte el botón *Seguir* en la acción del juego. Cero fricción. |
| **Amenaza/urgencia** | "Si no se llena, no despega." | Miedo a perderse el desenlace (FOMO) + responsabilidad compartida. |
| **Misterio / lore** | Cápsula "666", "36,6°", "el piloto tiene algo que decirte", "...y la 666 tiene nombre" | Genera teorías en comentarios → el algoritmo empuja el vídeo. |
| **Pocos posts, alta calidad** | 3 reels, mismo estilo visual (espacio, nave, tipografía condensada amarilla/roja) | Perfil coherente: quien entra entiende el concepto en 2 segundos. |
| **Arco narrativo en 3 actos** | 1) "100.000 cápsulas vacías… menos una" (2M) → 2) "El piloto" (308K) → 3) "¡Despegamos!" | Serie: cada vídeo obliga a ver el siguiente. |
| **Cross-platform** | Link en bio a TikTok | Duplica alcance; TikTok es donde nace lo viral. |
| **Historia destacada "Introducción"** | Explica las reglas | Convierte visitantes en seguidores. |
| **0 seguidos, "Cuenta oficial"** | Aura de proyecto/evento, no de persona | Más misterio y autoridad. |

## 2. Nuestra versión (concepto original)

- **Nombre / usuario:** `@encendemoselfaro`
- **Premisa:** Un faro abandonado en el fin del mundo con **100.000 luces apagadas**. Cada seguidor enciende una. Si no se encienden todas, el barco perdido nunca llega a puerto.
- **Número misterioso:** la luz **#0413** ya está encendida… y nadie sabe quién la encendió.

### Bio (copiar/pegar)
```
Cuenta oficial 🗼
Un faro. 100.000 luces.
Cada seguidor = 1 luz encendida.
Si no se enciende, el barco no vuelve.
👇 Mira la luz #0413
```

### Plan de 3 reels (el arco)
1. **"100.000 LUCES APAGADAS… MENOS UNA"** (gancho). Plano del faro en la noche, cámara sube por la torre, todas las ventanitas oscuras excepto una (#0413). Texto final: *"Sigue para encender la tuya."*
2. **"EL FARERO TIENE ALGO QUE DECIRTE"**. Silueta del farero, mensaje críptico: *"0413 · 47,2° S"*. Pide teorías en comentarios.
3. **"¡ENCENDEMOS!"** al llegar a un hito (10K/50K). El faro empieza a brillar proporcionalmente; *"...y la 0413 tiene nombre."*

Después: un reel por hito (25%, 50%, 75%, 100%) + respuestas a teorías de comentarios.

### Reglas de ejecución
- Mismo estilo visual en todo (noche azul, luz ámbar, tipografía condensada).
- Primeros 1,5 s = el número y la meta en pantalla.
- Publicar en TikTok, Reels y Shorts el mismo día; link cruzado en bio.
- Historia destacada "Introducción" con las reglas.
- Seguir a 0 cuentas. Responder comentarios solo "en personaje".
- Sitio web (`index.html`) con el contador para enlazar desde la bio.

## 3. Sitio con contador
`index.html` es una página estática (sin dependencias). Edita `SEGUIDORES` en el script y despliega en GitHub Pages / Vercel.
