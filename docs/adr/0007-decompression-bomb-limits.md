# ADR-0007: Límites Cuantitativos contra Bombas de Descompresión y Pixel Bombs en Procesamiento Multimedia

- **Estado**: Aceptada
- **Fecha**: 2026-11-10
- **Contexto**: Resolución de hallazgo bloqueante CHK007 en la auditoría de calidad de requisitos para la suite adversarial (`025-adversarial-test-suite`).

---

## Contexto

El procesamiento de archivos multimedia no confiables en la plataforma expone los servidores y servicios de fondo a ataques de agotamiento de memoria y denegación de servicio (DoS) mediante:
1. **Pixel Bombs / Bombas de Descompresión**: Archivos comprimidos de tamaño aparente pequeño (ej. pocos kilobytes o megabytes) que al expandirse en memoria RAM demandan gigabytes de espacio.
2. **Dimensiones Extremas**: Gráficos con millones de píxeles declarados que saturan los buffers de renderizado.
3. **Formatos Animados Desbordados**: Archivos GIF/WebP con cientos o miles de fotogramas que provocan consumo continuo de CPU.
4. **Profundidad de Color Elevada**: Archivos con más de 16 bits por canal que multiplican la huella de memoria durante la decodificación.

Sin límites numéricos duros y verificables antes y durante el procesamiento, la especificación técnica carecía de aserciones objetivas para compuertas de seguridad automáticas.

---

## Decisión

Se establecen los siguientes límites cuantitativos estrictos para la admisión y procesamiento de activos multimedia:

| Parámetro | Límite Máximo Permitido | Acción ante Incumplimiento |
|---|---|---|
| **Ancho máximo** | 8192 px | Rechazo previo antes de decodificar |
| **Alto máximo** | 8192 px | Rechazo previo antes de decodificar |
| **Resolución total** | 32 Megapíxeles (≤ 33,554,432 px) | Rechazo previo antes de decodificar |
| **Tamaño de archivo** | 25 MB (26,214,400 bytes) | Rechazo temprano en cabecera / transporte |
| **Ratio de descompresión** | 100:1 (ej. 25 MB → máx 2.5 GB descomprimido) | Aborto inmediato en flujo streaming |
| **Frames en animados** | 300 frames | Aborto inmediato durante lectura de metadatos |
| **Profundidad de color** | 16 bits por canal | Rechazo previo antes de rasterización |

La evaluación de estos límites DEBE realizarse en **modo streaming**, inspeccionando cabeceras y bloques iniciales sin almacenar el archivo completo sin comprimir en memoria volátil.

---

## Consecuencias

### Positivas
- **Protección Robusta contra OOM**: Garantiza que ningún proceso de procesamiento gráfico consuma más memoria de la presupuestada en el contenedor.
- **Rechazo Temprano y Barato**: Los límites dimensionales y de tamaño de archivo se evalúan antes de incurrir en costos computacionales de transformación.
- **Aserciones Deterministas**: Permite que las pruebas adversarias (property-based y casos límite) tengan umbrales exactos de verificación (ej. 25.1 MB, 8193 px, ratio 101:1).

### Negativas / Restricciones
- Imágenes de catálogo con resoluciones superiores a 8K o archivos mayores a 25 MB requerirán pre-optimización en el cliente antes de la carga.
