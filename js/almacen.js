/* ==========================================================
   almacen.js — Guardar y leer los datos (localStorage)
   ----------------------------------------------------------
   Todo se guarda en UNA sola clave como texto JSON:
   {
     presentadores: [{ id, nombre, activo }],
     programas:     [{ id, nombre, dias:[1..6], inicio, fin, titularId }],
     relevos:       [{ id, fecha, programaId, inicio, fin, titularId,
                       relevoId, motivo, observaciones, estado, creadoEn }],
     esEjemplo:     true | false
   }
   Se guardan los ID de las personas (no sus nombres) para que,
   si alguien cambia de nombre, la bitácora no se rompa.
   ========================================================== */

const CLAVE_ALMACEN = "ondaviva.bitacora.v1";

const Almacen = {
  /** Estructura vacía, para "empezar de cero". */
  vacio() {
    return { presentadores: [], programas: [], relevos: [], esEjemplo: false };
  },

  /** Lee los datos. Devuelve null si no hay nada guardado o si está dañado. */
  cargar() {
    try {
      const texto = localStorage.getItem(CLAVE_ALMACEN);
      if (!texto) return null;
      const limpio = Almacen.limpiar(JSON.parse(texto));
      if (!limpio) return null;
      if (limpio.omitidos) console.warn(`Se descartaron ${limpio.omitidos} registros dañados.`);
      return limpio.datos;
    } catch (error) {
      console.warn("No se pudieron leer los datos guardados:", error);
      return null;
    }
  },

  /** Guarda los datos. Devuelve true si funcionó. */
  guardar(datos) {
    try {
      localStorage.setItem(CLAVE_ALMACEN, JSON.stringify(datos));
      return true;
    } catch (error) {
      console.error("No se pudieron guardar los datos:", error);
      return false;
    }
  },

  /** Revisa que un objeto tenga la forma correcta (también sirve para restaurar copias). */
  esValido(datos) {
    return Boolean(
      datos && typeof datos === "object" &&
      Array.isArray(datos.presentadores) &&
      Array.isArray(datos.programas) &&
      Array.isArray(datos.relevos)
    );
  },

  /**
   * Devuelve una copia limpia de los datos: descarta los registros con forma
   * inválida (sin fecha, horas mal escritas, ids raros…) y corrige los tipos.
   * Así un archivo dañado o editado a mano no rompe la página ni mete HTML.
   * `omitidos` cuenta cuántos registros se descartaron.
   */
  limpiar(crudos) {
    if (!Almacen.esValido(crudos)) return null;
    const ID = /^[A-Za-z0-9_-]{1,64}$/;
    const FECHA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
    const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
    const texto = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
    const idOpcional = v => (typeof v === "string" && ID.test(v) ? v : null);
    const objeto = v => v && typeof v === "object" && !Array.isArray(v);
    let omitidos = 0;
    const filtrar = (lista, arreglar) => lista.flatMap(item => {
      const limpio = objeto(item) && ID.test(item.id) ? arreglar(item) : null;
      if (!limpio) { omitidos++; return []; }
      return [limpio];
    });

    const presentadores = filtrar(crudos.presentadores, p => {
      const nombre = texto(p.nombre, 80).trim();
      if (!nombre) return null;
      return { ...p, nombre, telefono: texto(p.telefono, 30), activo: p.activo !== false };
    });

    const programas = filtrar(crudos.programas, p => {
      const nombre = texto(p.nombre, 80).trim();
      const dias = Array.isArray(p.dias)
        ? [...new Set(p.dias.map(Number).filter(d => Number.isInteger(d) && d >= 1 && d <= 6))]
        : [];
      if (!nombre || !dias.length || !HORA.test(p.inicio) || !HORA.test(p.fin) || p.fin <= p.inicio) return null;
      return { ...p, nombre, dias, titularId: idOpcional(p.titularId) || "", activo: p.activo !== false };
    });

    const relevos = filtrar(crudos.relevos, r => {
      if (!FECHA.test(r.fecha) || !HORA.test(r.inicio) || !HORA.test(r.fin) || r.fin <= r.inicio) return null;
      if (!Object.prototype.hasOwnProperty.call(ESTADOS, r.estado)) return null;
      const programaId = idOpcional(r.programaId);
      const titularId = idOpcional(r.titularId);
      if (!programaId || !titularId) return null;
      return {
        ...r,
        programaId, titularId,
        relevoId: r.estado === "cubierto" ? idOpcional(r.relevoId) : null,
        motivo: texto(r.motivo, 40),
        observaciones: texto(r.observaciones, 1000),
      };
    });

    return {
      datos: { ...crudos, presentadores, programas, relevos, esEjemplo: crudos.esEjemplo === true },
      omitidos,
    };
  },
};
