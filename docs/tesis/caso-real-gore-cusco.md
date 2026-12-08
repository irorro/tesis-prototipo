# Caso con documentos reales del Portal de Transparencia del GORE Cusco

Fuente: <https://transparencia.regioncusco.gob.pe/Documento-Normativo/2> (Resoluciones Ejecutivas Regionales) y
<https://transparencia.regioncusco.gob.pe/Documento-Normativo/25> (Contratos Obras por Impuesto). Los PDF descargados
están en la carpeta compartida `Contratos GORE Cusco - Portal de Transparencia` (53 contratos COI y 176 resoluciones;
50 resoluciones de 2014–2015 devolvieron error 404 en el servidor). Todos son escaneos sin texto: las cifras se leyeron
con OCR y se contrastaron entre resoluciones.

## Obra elegida

**Convenio de Inversión N.° 001-2022-GR CUSCO**, obra por impuestos con Hudbay Perú S.A.C.: «Mejoramiento y ampliación
del servicio de saneamiento básico en los sectores de Jauchillica, Cerropampa, Pullahuayo, Sipina, Huancoma, Condorpampa,
Soromaque, Huacachara y Pucuto de la C.C. de Qhehuincha, distrito de Livitaca, provincia de Chumbivilcas». Convenio
suscrito el 7 de octubre de 2022, inicio de obra el 4 de noviembre de 2022, plazo de 440 días.

| Hecho | Monto (S/) | Documento | Acumulado neto sobre S/ 14 845 332.69 |
|---|---|---|---|
| Monto inicial del convenio | 14 845 332.69 | RER 453-2023 (cuadro) | — |
| Mayores trabajos N.° 01 | 2 588 034.67 | RER 300-2023 (29 may 2023) | 17.43 % |
| Deductivo N.° 01 (vinculado) | −518 028.21 | RER 300-2023 | 13.94 % |
| Mayores trabajos N.° 02 | 214 115.44 | RER 570-2023 (14 nov 2023) | 15.38 % |
| Mayores trabajos N.° 03 | 272 126.84 | RER 634-2023 (21 dic 2023) | 17.21 % |
| Deductivo N.° 02 (vinculado) | −33 911.02 | RER 634-2023 | 16.99 % |
| **Monto modificado** | **17 367 670.41** | RER 634-2023 | |

La suma coincide con el monto modificado que publica la RER 634-2023, lo que valida la lectura por OCR.
El contrato registrado en la cadena es `COI.004.2022` (contrato de la entidad privada supervisora de esta obra, el único
documento contractual de la obra que está en el portal); el convenio mismo no está publicado en esas páginas.

## Cómo se reproduce

```powershell
npm run nodo                                                   # en otra terminal
$env:DATOS_OBRAS = "datos/obras-gore-cusco.json"; npx hardhat run scripts/desplegar.ts --network localhost
npm run repositorio                                            # en otra terminal
npx hardhat run scripts/caso-real.ts --network localhost
```

Resultado obtenido el 8 de diciembre de 2026: las cinco modificaciones quedan válidas con la autorización del titular
(la propia resolución, registrada con su SHA-256), el monto vigente en la cadena es S/ 17 367 670.41 y la verificación
de documentos (RF10) da verdadero para el PDF original y falso al alterar un solo byte.

## Límites que hay que declarar

1. **Marco legal distinto.** Esta obra se rige por la Ley N.° 29230 y su Reglamento (D. S. 210-2022-EF, arts. 97 y 98:
   tope de 30 % sobre el convenio), no por los tramos de 15, 30 y 50 % de la Ley N.° 32069 que modelan las reglas SLA.
   El resultado coincide (todas válidas con la autorización del titular), pero la base legal difiere. Decisión pendiente
   de los autores y del asesor.
2. **Base del porcentaje.** La RER 300-2023 calcula sobre el presupuesto base (S/ 14 358 993.57); las demás, sobre el monto
   total del convenio (S/ 14 845 332.69). Se usó la segunda, que repiten las RER 453, 570 y 634.
3. **Contrato.** El convenio no figura en el portal: su monto y plazo se tomaron de lo que citan las resoluciones.
4. **Sin ampliaciones de plazo.** Las resoluciones leídas no aprueban ampliaciones, así que SLA-07 y SLA-08 no se
   ejercen con este caso.
5. **Personas.** Las cuentas y nombres de los actores son de prueba; no se usan nombres de funcionarios.
6. Otros casos posibles aún sin analizar: RER 177-2026 y 233-2026 (IOARR de equipos de rayos X, S/ 20 839 000, mayores
   trabajos N.° 01 y 02) y RER 218-2026 (institución educativa, S/ 30 549 783, 740 días).
