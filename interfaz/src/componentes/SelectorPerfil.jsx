// Pantalla de inicio: cada persona elige su perfil por su nombre y su papel, no por una cuenta técnica.
import { despliegue } from "../cadena.js";
import { PERFILES } from "../textos.js";

export function SelectorPerfil({ cuentas, actores, obras, alElegir }) {
  const administrador = despliegue.administrador.toLowerCase();
  const conocidas = new Set([administrador, ...actores.map((actor) => actor.cuenta)]);
  const sinRol = cuentas.find((cuenta) => !conocidas.has(cuenta));

  const grupos = [
    ...obras.map((obra) => ({
      titulo: `Responsables de la obra ${obra.codigo}`,
      detalle: obra.descripcion,
      perfiles: actores
        .filter((actor) => actor.codigoObra === obra.codigo)
        .map((actor) => ({ cuenta: actor.cuenta, rol: actor.rol, nombre: actor.nombre })),
    })),
    {
      titulo: "Supervisión del sistema",
      detalle: "Registro de obras y control de todas ellas.",
      perfiles: [
        { cuenta: administrador, rol: "Administrador", nombre: "Administración del sistema" },
        ...actores
          .filter((actor) => actor.rol === "OrganoControl")
          .map((actor) => ({ cuenta: actor.cuenta, rol: "OrganoControl", nombre: actor.nombre })),
      ],
    },
    ...(sinRol
      ? [
          {
            titulo: "Prueba de acceso",
            detalle: "Para comprobar que el sistema rechaza a quien no tiene permisos.",
            perfiles: [{ cuenta: sinRol, rol: "SinRol", nombre: "Persona sin papel asignado" }],
          },
        ]
      : []),
  ];

  return (
    <section className="tarjeta" aria-labelledby="titulo-perfil">
      <div>
        <h2 id="titulo-perfil">¿Con qué perfil desea entrar?</h2>
        <p className="subtitulo">
          Elija su nombre. Verá solo lo que su papel le permite hacer en cada obra.
        </p>
      </div>
      {grupos.map((grupo) => (
        <div key={grupo.titulo} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div>
            <h3>{grupo.titulo}</h3>
            <p className="subtitulo">{grupo.detalle}</p>
          </div>
          <div className="perfiles">
            {grupo.perfiles.map((perfil) => (
              <button
                key={`${grupo.titulo}-${perfil.cuenta}`}
                type="button"
                className="perfil"
                onClick={() => alElegir(perfil.cuenta)}
              >
                <span className="perfil-rol">{PERFILES[perfil.rol].nombre}</span>
                <span className="perfil-nombre">{perfil.nombre}</span>
                <span className="perfil-hace">{PERFILES[perfil.rol].hace}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
