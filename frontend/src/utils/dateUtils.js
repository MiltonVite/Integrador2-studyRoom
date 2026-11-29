/**
 * UTILIDADES DE FECHA Y HORA ROBUSTAS PARA EL SISTEMA
 * Evitan desfaces de zona horaria (UTC vs Hora local de Perú GMT-5).
 */

/**
 * Obtiene la fecha en formato YYYY-MM-DD en la zona horaria local del navegador/usuario.
 * @param {Date|string|number} dateInput 
 * @returns {string} Fecha en formato YYYY-MM-DD
 */
export const getLocalDateString = (dateInput = new Date()) => {
  if (!dateInput) return '';

  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    // Extraer YYYY-MM-DD directamente si está presente en el string
    const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) {
      return match[1];
    }
  }

  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (!d || isNaN(d.getTime())) return '';

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Obtiene la fecha de mañana en formato YYYY-MM-DD local
 * @returns {string} Fecha de mañana YYYY-MM-DD
 */
export const getTomorrowDateString = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return getLocalDateString(d);
};

/**
 * Obtiene la hora actual del sistema/PC en formato HH:mm
 * @param {Date} dateInput
 * @returns {string} HH:mm
 */
export const getHoraActualPC = (dateInput = new Date()) => {
  const d = dateInput instanceof Date ? dateInput : new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/**
 * Obtiene una hora redondeada al cuarto de hora más próximo basada en la hora de la PC.
 * @param {Date} dateInput
 * @returns {string} HH:mm
 */
export const getValidCampusHour = (dateInput = new Date()) => {
  const d = dateInput instanceof Date ? dateInput : new Date();
  const h = d.getHours();
  const m = d.getMinutes();

  let roundedM = Math.ceil(m / 15) * 15;
  let resH = h;
  if (roundedM >= 60) {
    resH = (resH + 1) % 24;
    roundedM = 0;
  }
  return `${String(resH).padStart(2, '0')}:${String(roundedM).padStart(2, '0')}`;
};

/**
 * Suma o resta días a una fecha en formato YYYY-MM-DD
 * @param {string} dateStr Fecha YYYY-MM-DD
 * @param {number} days Número de días a sumar o restar
 * @returns {string} Nueva fecha YYYY-MM-DD
 */
export const addDaysToDate = (dateStr, days) => {
  const d = parseDateTime(dateStr) || new Date();
  d.setDate(d.getDate() + days);
  return getLocalDateString(d);
};

/**
 * Parsea con seguridad cualquier formato de fecha/hora a un objeto Date local
 * @param {string|Date} dateInput 
 * @returns {Date|null}
 */
export const parseDateTime = (dateInput) => {
  if (!dateInput) return null;
  if (dateInput instanceof Date) return dateInput;

  let s = String(dateInput).trim();
  // Normalizar formato SQL '2026-11-25 10:00:00' -> '2026-11-25T10:00:00'
  if (s.includes(' ') && !s.includes('T')) {
    s = s.replace(' ', 'T');
  }

  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
};

/**
 * Formatea una fecha u hora ISO/SQL a HH:mm (24 horas)
 * @param {string|Date} dateStr 
 * @returns {string} Formato HH:mm
 */
export const formatHHmm = (dateStr) => {
  if (!dateStr) return '--:--';
  if (typeof dateStr === 'string') {
    const trimmed = dateStr.trim();
    // 1. Si es "HH:mm" o "HH:mm:ss"
    const matchSimple = trimmed.match(/^(\d{1,2}):(\d{2})/);
    if (matchSimple) {
      return `${matchSimple[1].padStart(2, '0')}:${matchSimple[2]}`;
    }
    // 2. Si contiene fecha y hora (ej: "2026-11-26T08:30:00...")
    const matchDateTime = trimmed.match(/[T\s](\d{1,2}):(\d{2})/);
    if (matchDateTime) {
      return `${matchDateTime[1].padStart(2, '0')}:${matchDateTime[2]}`;
    }
  }

  const d = dateStr instanceof Date ? dateStr : new Date(dateStr);
  if (!d || isNaN(d.getTime())) return '--:--';
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
};

export const extractMinutes = (input) => {
  if (input === null || input === undefined || input === '') return null;
  if (input instanceof Date) {
    return isNaN(input.getTime()) ? null : input.getHours() * 60 + input.getMinutes();
  }
  const s = String(input).trim();
  // 1. Si viene como hora pura "HH:mm" o "HH:mm:ss"
  const matchSimple = s.match(/^(\d{1,2}):(\d{2})/);
  if (matchSimple) {
    return parseInt(matchSimple[1], 10) * 60 + parseInt(matchSimple[2], 10);
  }
  // 2. Si contiene fecha y hora (ej: "2026-11-26T08:30:00...")
  const matchDateTime = s.match(/[T\s](\d{1,2}):(\d{2})/);
  if (matchDateTime) {
    return parseInt(matchDateTime[1], 10) * 60 + parseInt(matchDateTime[2], 10);
  }
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    return d.getHours() * 60 + d.getMinutes();
  }
  return null;
};

/**
 * Determina si una reserva ocupa o se solapa con un bloque horario [hora:00, hora+1:00)
 * @param {string} slotHour Cadena en formato "HH:00" (ej: "10:00")
 * @param {string|Date} horaInicio Inicio de la reserva
 * @param {string|Date} horaFin Fin de la reserva
 * @returns {{ occupies: boolean, isStart: boolean, isEnd: boolean }}
 */
export const checkSlotOverlap = (slotHour, horaInicio, horaFin) => {
  const [slotH] = slotHour.split(':').map(Number);
  const slotStartMinutes = slotH * 60;
  const slotEndMinutes = (slotH + 1) * 60;

  const resStartMinutes = extractMinutes(horaInicio);
  if (resStartMinutes === null) return { occupies: false, isStart: false, isEnd: false };

  let resEndMinutes = extractMinutes(horaFin);
  if (resEndMinutes === null || resEndMinutes <= resStartMinutes) {
    // Si no tiene fin o es inválido, asumir duración de 1 hora (60 minutos)
    resEndMinutes = resStartMinutes + 60;
  }

  // Se solapa si el inicio es anterior al fin del slot Y el fin es posterior al inicio del slot
  const occupies = resStartMinutes < slotEndMinutes && resEndMinutes > slotStartMinutes;
  const isStart = resStartMinutes >= slotStartMinutes && resStartMinutes < slotEndMinutes;
  const isEnd = resEndMinutes > slotStartMinutes && resEndMinutes <= slotEndMinutes;

  return { occupies, isStart, isEnd };
};

/**
 * Valida si un estudiante ya cuenta con una reserva activa o confirmada para una fecha determinada.
 * Política institucional: Máximo 1 reserva por día por estudiante (titular o acompañante).
 * @param {string} codigo Código institucional del estudiante (ej: U202110456)
 * @param {string} fecha Fecha en formato YYYY-MM-DD
 * @param {Array} reservas Lista de reservas registradas en el sistema
 * @returns {{ tieneReserva: boolean, reservaExistente: object | null }}
 */
export const verificarEstudianteTieneReservaEnFecha = (codigo, fecha, reservas) => {
  if (!codigo || !fecha || !Array.isArray(reservas)) {
    return { tieneReserva: false, reservaExistente: null };
  }

  const cleanCode = String(codigo).trim().toUpperCase();
  if (!cleanCode) return { tieneReserva: false, reservaExistente: null };

  const encontrada = reservas.find((r) => {
    // Si la reserva fue cancelada, no impide realizar una nueva reserva
    const estadoCod = r.estado?.codigo || (typeof r.estado === 'string' ? r.estado : '');
    if (estadoCod === 'CANCELADA') return false;

    // Comparar fecha de reserva (normalizando YYYY-MM-DD)
    const rFecha = r.fecha || getLocalDateString(r.hora_inicio) || (r.hora_inicio ? String(r.hora_inicio).slice(0, 10) : '');
    if (rFecha !== fecha) return false;

    // 1. Verificar si es el estudiante titular
    const titCode = String(
      r.codigo_estudiante || r.codigo_alumno || r.titular_codigo || r.usuario?.codigo_institucional || ''
    ).trim().toUpperCase();
    if (titCode === cleanCode) return true;

    // 2. Verificar si está registrado en la lista de integrantes/acompañantes
    if (Array.isArray(r.integrantes)) {
      const esMiembro = r.integrantes.some((m) => {
        const mCode = String(
          m.codigo_estudiante || m.codigo_institucional || m.codigo || ''
        ).trim().toUpperCase();
        return mCode === cleanCode;
      });
      if (esMiembro) return true;
    }

    return false;
  });

  return { tieneReserva: Boolean(encontrada), reservaExistente: encontrada || null };
};
