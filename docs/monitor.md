# Monitor de la red

El monitor es una aplicación aparte de la interfaz del prototipo. Muestra cómo fluye cada operación
por la red local: qué actor la envió, a qué contrato llegó, qué resultado quedó registrado y en qué
bloque. Sirve para la demostración y la sustentación: mientras alguien opera la interfaz, el monitor
muestra en otra pantalla lo que ocurre en la cadena.

## Cómo se abre

Con la red, el despliegue y el repositorio documental ya levantados:

```bash
npm run monitor
```

Se abre en `http://127.0.0.1:5174`.

## De dónde salen los datos

Todo lo que muestra el monitor sale del nodo local, no de datos simulados:

- **Bloques y transacciones:** los lee del nodo cada segundo, desde el bloque 0.
- **Funciones y eventos:** traduce cada transacción y cada evento con las ABI de los contratos, las
  mismas que usa la interfaz.
- **Nombres de las personas:** los toma del repositorio documental, porque en la cadena solo están las
  cuentas (RNF04).

El monitor solo lee: no envía transacciones ni modifica nada. Si el nodo se reinicia, empieza de nuevo.

## Qué muestra

| Panel | Qué representa |
|---|---|
| Indicadores | Bloque actual, transacciones, obras, aprobaciones, observaciones, gas e integridad de la cadena |
| Flujo de transacciones | Grafo en capas: actores, contratos y resultados. El grosor de cada conexión crece con el número de transacciones, y cada transacción nueva viaja como un pulso por su recorrido |
| Operaciones recientes | Cinta con las últimas transacciones, quién las hizo, en qué obra y con qué resultado |
| Cadena de bloques | Cada bloque con su huella y la del bloque anterior. Entre bloques, ✓ si el enlace coincide y ✕ si no |
| Gas por bloque | Actividad de los últimos 40 bloques, con el color del resultado |
| Contenido del bloque | Huellas, enlace con el anterior y transacciones del bloque elegido, con sus eventos |

## Integridad de la cadena

Cada bloque guarda la huella del anterior. El monitor compara esas huellas y cuenta cuántos enlaces
coinciden. Si alguien alterara un bloque, su huella cambiaría y el enlace siguiente dejaría de coincidir,
así que el indicador pasaría de "Íntegra" a "Alterada".

## Modo de reproducción

"Reproducir desde el bloque 0" vuelve a recorrer la historia de la cadena bloque a bloque, con los
pulsos de cada transacción, a la velocidad elegida. Permite mostrar en la sustentación cómo se construyó
el registro de una obra sin repetir las operaciones.

## Limitaciones

- Una operación que el contrato rechaza no llega a un bloque, así que el monitor no la muestra.
- El órgano de control aparece en el grafo, pero no envía transacciones: solo consulta.
- Los tiempos y el gas son de una red local de un solo nodo y no representan una red en producción.
