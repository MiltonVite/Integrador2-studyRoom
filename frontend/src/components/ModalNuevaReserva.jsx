import React, { useEffect, useMemo } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, Calendar, Clock, Users, User, FileText, UserPlus, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { crearReservaSchema } from '../schemas/reservaSchema';
import {
  getLocalDateString,
  formatHHmm,
  extractMinutes,
  getValidCampusHour,
  verificarEstudianteTieneReservaEnFecha,
} from '../utils/dateUtils';

const getNextQuarterHourString = () => {
  return getValidCampusHour();
};

export const INTERVALOS_15_MIN = (() => {
  const options = [];
  // Generar opciones cada 15 minutos cubriendo las 24 horas del día
  for (let totalMin = 0; totalMin < 24 * 60; totalMin += 15) {
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    const hh = String(h).padStart(2, '0');
    const mm = String(m).padStart(2, '0');
    const val = `${hh}:${mm}`;
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h > 12 ? h - 12 : (h === 0 ? 12 : h);
    const h12Str = String(h12).padStart(2, '0');
    const isCampusTime = totalMin >= 8 * 60 + 30 && totalMin <= 21 * 60;
    const label = `${val}  (${h12Str}:${mm} ${ampm})${isCampusTime ? ' • Campus' : ''}`;
    options.push({ value: val, label });
  }
  return options;
})();

export const ModalNuevaReserva = ({ isOpen, onClose, onSuccess, preselectedRoomId, preselectedHour, preselectedDate }) => {
  const { salas, reservas, reservarSala, addToast } = useApp();

  const initialSalaId = preselectedRoomId || salas.find((s) => s.estado === 'LIBRE' && s.habilitada !== false)?.id || 1;

  // Encontrar sala seleccionada inicialmente
  const defaultSala = salas.find((s) => s.id === Number(initialSalaId)) || salas[0];

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isValid, isSubmitting },
  } = useForm({
    resolver: (values, context, options) => {
      const sala = salas.find((s) => s.id === Number(values.salaId)) || salas[0];
      const schema = crearReservaSchema(sala?.capacidad || 6);
      return zodResolver(schema)(values, context, options);
    },
    mode: 'onChange',
    defaultValues: {
      salaId: initialSalaId,
      codigoEstudiante: '',
      nombreEstudiante: '',
      correoEstudiante: '',
      fechaReserva: preselectedDate || getLocalDateString(),
      horaInicio: preselectedHour || getNextQuarterHourString(),
      duracionMinutos: 60,
      origenReserva: 'MANUAL',
      notas: '',
      integrantesExtra: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'integrantesExtra',
  });

  const watchedSalaId = watch('salaId');
  const watchedCodigo = watch('codigoEstudiante');
  const watchedIntegrantes = watch('integrantesExtra') || [];
  const watchedHoraInicio = watch('horaInicio') || '07:00';
  const watchedFechaReserva = watch('fechaReserva') || getLocalDateString();
  const watchedDuracion = Number(watch('duracionMinutos')) || 60;

  // Validar si el estudiante titular o algún acompañante ya tiene reserva en la fecha seleccionada
  const validacionTitular = useMemo(() => {
    return verificarEstudianteTieneReservaEnFecha(watchedCodigo, watchedFechaReserva, reservas);
  }, [watchedCodigo, watchedFechaReserva, reservas]);

  const validacionAcompanantes = useMemo(() => {
    const codTitularLimpio = (watchedCodigo || '').trim().toUpperCase();
    return (watchedIntegrantes || []).map((item, idx) => {
      const code = item.codigo?.trim().toUpperCase();
      if (!code) return { code, yaTiene: false, mensaje: '' };

      // Validar si es igual al titular
      if (codTitularLimpio && code === codTitularLimpio) {
        return {
          code,
          yaTiene: true,
          mensaje: 'Este código ya fue ingresado como titular de la reserva.',
        };
      }

      // Validar si se repite en otros acompañantes previos
      const repetidoPrevio = watchedIntegrantes.slice(0, idx).some(
        (prev) => prev.codigo?.trim().toUpperCase() === code
      );
      if (repetidoPrevio) {
        return {
          code,
          yaTiene: true,
          mensaje: 'Código duplicado entre los acompañantes.',
        };
      }

      const check = verificarEstudianteTieneReservaEnFecha(code, watchedFechaReserva, reservas);
      if (check.tieneReserva) {
        const horaStr = check.reservaExistente?.hora_inicio
          ? formatHHmm(check.reservaExistente.hora_inicio)
          : '';
        const salaStr = check.reservaExistente?.sala_nombre || 'otra sala';
        return {
          code,
          yaTiene: true,
          mensaje: `Ya cuenta con una reserva hoy en ${salaStr} (${horaStr}). Límite: 1 reserva/día.`,
        };
      }

      return { code, yaTiene: false, mensaje: '' };
    });
  }, [watchedIntegrantes, watchedCodigo, watchedFechaReserva, reservas]);

  const algunAcompananteInvalido = validacionAcompanantes.some((a) => a.yaTiene);

  // Calcular disponibilidad DINÁMICA de cada sala según la fecha y hora seleccionada
  const salasConDisponibilidad = useMemo(() => {
    const [h, m] = (watchedHoraInicio || '07:00').split(':').map(Number);
    const targetStart = (isNaN(h) ? 7 : h) * 60 + (isNaN(m) ? 0 : m);
    const targetEnd = targetStart + (watchedDuracion || 60);

    return salas.map((s) => {
      // Buscar si esta sala tiene alguna reserva que choque con la fecha y horas elegidas
      const reservaSolapada = (reservas || []).find((r) => {
        if (Number(r.sala_id) !== Number(s.id)) return false;
        if (r.estado?.codigo === 'CANCELADA') return false;

        const rFecha = r.fecha || getLocalDateString(r.hora_inicio);
        if (rFecha !== watchedFechaReserva) return false;

        const rStart = extractMinutes(r.hora_inicio);
        let rEnd = extractMinutes(r.hora_fin);
        if (rStart === null) return false;
        if (rEnd === null || rEnd <= rStart) rEnd = rStart + 60;

        // Choque de intervalos abiertos: [targetStart, targetEnd) y [rStart, rEnd)
        return targetStart < rEnd && targetEnd > rStart;
      });

      const estaDeshabilitada = s.habilitada === false || s.estado === 'DESHABILITADA' || s.estado === 'MANTENIMIENTO';
      const estaOcupada = estaDeshabilitada || Boolean(reservaSolapada);
      const horarioOcupadoStr = estaDeshabilitada
        ? (s.motivo_deshabilitada || 'Mantenimiento')
        : reservaSolapada
          ? `${formatHHmm(reservaSolapada.hora_inicio)} - ${formatHHmm(reservaSolapada.hora_fin)}`
          : '';

      return {
        ...s,
        estaDeshabilitada,
        estaOcupada,
        horarioOcupadoStr,
      };
    });
  }, [salas, reservas, watchedFechaReserva, watchedHoraInicio, watchedDuracion]);

  // Si la sala seleccionada actualmente queda ocupada en el horario elegido, reasignar a la primera libre
  useEffect(() => {
    const room = salasConDisponibilidad.find((s) => s.id === Number(watchedSalaId));
    if (room?.estaOcupada) {
      const primeraLibre = salasConDisponibilidad.find((s) => !s.estaOcupada);
      if (primeraLibre) {
        setValue('salaId', primeraLibre.id, { shouldValidate: true });
      }
    }
  }, [salasConDisponibilidad, watchedSalaId, setValue]);

  const salaSeleccionada = useMemo(() => {
    return salas.find((s) => s.id === Number(watchedSalaId)) || salas[0];
  }, [salas, watchedSalaId]);

  // Limpiar y resetear el formulario únicamente cuando el modal pasa de cerrado a abierto
  useEffect(() => {
    if (isOpen) {
      const initialId = preselectedRoomId || salas.find((s) => s.estado === 'LIBRE')?.id || (salas[0]?.id || 1);
      reset({
        salaId: initialId,
        codigoEstudiante: '',
        nombreEstudiante: '',
        correoEstudiante: '',
        fechaReserva: preselectedDate || getLocalDateString(),
        horaInicio: preselectedHour || getNextQuarterHourString(),
        duracionMinutos: 60,
        origenReserva: 'MANUAL',
        notas: '',
        integrantesExtra: [],
      });
    }
  }, [isOpen, preselectedRoomId, preselectedHour, preselectedDate]);

  // Sincronizar correo institucional al escribir el código
  const handleCodigoChange = (e) => {
    const val = e.target.value.toUpperCase();
    setValue('codigoEstudiante', val, { shouldValidate: true });
    if (val) {
      setValue('correoEstudiante', `${val.toLowerCase().trim()}@utp.edu.pe`, { shouldValidate: true });
    } else {
      setValue('correoEstudiante', '', { shouldValidate: true });
    }
  };

  const handleAgregarCompanero = () => {
    const max = salaSeleccionada?.capacidad || 6;
    if (1 + fields.length < max) {
      append({ codigo: '' });
    } else {
      addToast(`La sala tiene capacidad máxima de ${max} personas`, 'warning');
    }
  };

  const onSubmit = async (data) => {
    // Validar regla de 1 reserva por día por estudiante
    if (validacionTitular.tieneReserva) {
      addToast(
        `El estudiante ${data.codigoEstudiante} ya tiene una reserva registrada para el día ${data.fechaReserva}. La política institucional solo permite 1 reserva por día por estudiante.`,
        'error'
      );
      return;
    }

    if (algunAcompananteInvalido) {
      addToast(
        'Uno o más compañeros de estudio ya cuentan con una reserva para esta fecha o están duplicados.',
        'error'
      );
      return;
    }

    try {
      const acompanantesLimpio = (data.integrantesExtra || [])
        .map((i) => i.codigo?.toUpperCase().trim())
        .filter(Boolean);

      const nuevaReserva = await reservarSala(Number(data.salaId), {
        codigo_estudiante: data.codigoEstudiante.toUpperCase().trim(),
        nombre_estudiante: data.codigoEstudiante.toUpperCase().trim(),
        correo: `${data.codigoEstudiante.toLowerCase().trim()}@utp.edu.pe`,
        integrantes: 1 + acompanantesLimpio.length,
        duracion: Number(data.duracionMinutos),
        hora_inicio: data.horaInicio,
        fecha: data.fechaReserva,
        origen: data.origenReserva,
        notas: data.notas || '',
        integrantes_secundarios: acompanantesLimpio,
      });

      if (onSuccess && typeof onSuccess === 'function') {
        onSuccess(data.fechaReserva, nuevaReserva);
      }

      onClose();
    } catch (_) {
      // Notificado en toast
    }
  };

  if (!isOpen) return null;

  const maxCapacidad = salaSeleccionada?.capacidad || 6;
  const totalPersonas = 1 + watchedIntegrantes.filter((i) => i.codigo && i.codigo.trim() !== '').length;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: '620px' }} onClick={(e) => e.stopPropagation()}>
        {/* Cabecera del Modal */}
        <div className="modal-header">
          <div>
            <h2>+ Reservar Nueva Sala de Estudio</h2>
            <span style={{ fontSize: '11.5px', color: '#64748b' }}>
              Validación con React Hook Form & Zod Schema
            </span>
          </div>
          <button className="btn-icon-action" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="modal-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>

            {/* 1. SELECCIÓN DE SALA (FK: sala_id) */}
            <div className="form-group">
              <label className="form-label">
                Seleccionar Sala de Estudio <span style={{ color: '#c8102e' }}>*</span>
              </label>
              <select
                className={`form-select ${errors.salaId ? 'input-error' : ''}`}
                {...register('salaId')}
              >
                {salasConDisponibilidad.map((s) => (
                  <option key={s.id} value={s.id} disabled={s.estaOcupada}>
                    {s.nombre} ({s.codigo}) • Capacidad: {s.capacidad} prs.{' '}
                    {s.estaDeshabilitada
                      ? `[DESHABILITADA: ${s.horarioOcupadoStr}]`
                      : s.estaOcupada
                        ? `[Ocupada: ${s.horarioOcupadoStr}]`
                        : '[Disponible]'}
                  </option>
                ))}
              </select>
              {errors.salaId ? (
                <span className="form-error-text">
                  <AlertCircle size={13} /> {errors.salaId.message}
                </span>
              ) : (
                <span className="form-helper-text" style={{ color: '#1e293b', fontWeight: 600 }}>
                  Disponibilidad para {watchedFechaReserva} a las {watchedHoraInicio} ({watchedDuracion} min):{' '}
                  <strong style={{ color: '#0f172a' }}>
                    {salasConDisponibilidad.filter((s) => !s.estaOcupada).length} de {salas.length} libres
                  </strong>
                </span>
              )}
            </div>

            {/* 2. DATOS DEL TITULAR (Solo Código de Alumno UTP) */}
            <div className="form-group">
              <label className="form-label">
                Código Alumno (UTP) <span style={{ color: '#c8102e' }}>*</span>
              </label>
              <input
                type="text"
                className={`form-input ${errors.codigoEstudiante || validacionTitular.tieneReserva ? 'input-error' : ''}`}
                placeholder="Ej: U202110456"
                maxLength={12}
                value={watchedCodigo || ''}
                onChange={handleCodigoChange}
              />
              {errors.codigoEstudiante ? (
                <span className="form-error-text">
                  <AlertCircle size={13} /> {errors.codigoEstudiante.message}
                </span>
              ) : validacionTitular.tieneReserva ? (
                <div
                  style={{
                    marginTop: '6px',
                    padding: '8px 12px',
                    backgroundColor: '#fff1f2',
                    border: '1px solid #fecdd3',
                    borderRadius: '8px',
                    color: '#9f1239',
                    fontSize: '12px',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <AlertCircle size={16} color="#e11d48" style={{ flexShrink: 0 }} />
                  <span>
                    El alumno <strong>{watchedCodigo}</strong> ya tiene una reserva para el {watchedFechaReserva} en{' '}
                    {validacionTitular.reservaExistente?.sala_nombre || 'otra sala'} (
                    {formatHHmm(validacionTitular.reservaExistente?.hora_inicio)} -{' '}
                    {formatHHmm(validacionTitular.reservaExistente?.hora_fin)}). La política del campus permite{' '}
                    <strong>1 sola reserva por día</strong>.
                  </span>
                </div>
              ) : (
                <span className="form-helper-text">Formato: U + dígitos numéricos (ej: U202110456)</span>
              )}
            </div>

            {/* 3. PARÁMETROS HORARIOS (hora_inicio, hora_fin / duracion_minutos) */}
            <div style={{ display: 'grid', gridTemplateColumns: '1.05fr 1.35fr 1fr', gap: '12px' }}>
              <div className="form-group">
                <label className="form-label">Fecha de Reserva <span style={{ color: '#c8102e' }}>*</span></label>
                <input
                  type="date"
                  className={`form-input ${errors.fechaReserva ? 'input-error' : ''}`}
                  min={getLocalDateString()}
                  {...register('fechaReserva')}
                />
                {errors.fechaReserva && (
                  <span className="form-error-text">
                    <AlertCircle size={13} /> {errors.fechaReserva.message}
                  </span>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Hora Inicio <span style={{ color: '#c8102e' }}>*</span></label>
                <select
                  className={`form-select ${errors.horaInicio ? 'input-error' : ''}`}
                  {...register('horaInicio')}
                >
                  {INTERVALOS_15_MIN.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {errors.horaInicio ? (
                  <span className="form-error-text">
                    <AlertCircle size={13} /> {errors.horaInicio.message}
                  </span>
                ) : (
                  <span className="form-helper-text">Horario UTP: 08:30 a 21:00 (Rango cada 15m)</span>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Duración</label>
                <select className="form-select" {...register('duracionMinutos')}>
                  <option value={60}>1 Hora (60 min)</option>
                  <option value={120}>2 Horas (120 min)</option>
                </select>
              </div>
            </div>

            {/* 4. AFORO E INTEGRANTES (cantidad_integrantes y tabla reserva_integrantes) */}
            <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <div>
                  <label className="form-label" style={{ marginBottom: 0 }}>
                    Compañeros de Estudio ({totalPersonas} de máx. {maxCapacidad} personas)
                  </label>
                  {errors.integrantesExtra?.message && (
                    <span className="form-error-text" style={{ marginTop: '2px' }}>
                      <AlertCircle size={12} /> {errors.integrantesExtra.message}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleAgregarCompanero}
                  disabled={1 + fields.length >= maxCapacidad}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    color: 1 + fields.length >= maxCapacidad ? '#94a3b8' : '#c8102e',
                    background: 'none',
                    border: 'none',
                    cursor: 1 + fields.length >= maxCapacidad ? 'not-allowed' : 'pointer',
                  }}
                >
                  <UserPlus size={14} /> + Agregar Compañero
                </button>
              </div>

              {/* Lista de Acompañantes para la tabla reserva_integrantes */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {fields.map((field, index) => {
                  const errorCampo = errors.integrantesExtra?.[index]?.codigo;
                  const alertaAcompanante = validacionAcompanantes[index];
                  const tieneErrorAcompanante = errorCampo || alertaAcompanante?.yaTiene;

                  return (
                    <div key={field.id} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <input
                          type="text"
                          className={`form-input ${tieneErrorAcompanante ? 'input-error' : ''}`}
                          placeholder={`Código de Integrante #${index + 2} (ej: U20211046)`}
                          maxLength={12}
                          style={{ flex: 1, height: '36px', fontSize: '12.5px' }}
                          {...register(`integrantesExtra.${index}.codigo`)}
                        />
                        <button
                          type="button"
                          onClick={() => remove(index)}
                          style={{
                            width: '36px',
                            height: '36px',
                            border: '1px solid #fee2e2',
                            backgroundColor: '#fff1f2',
                            color: '#e11d48',
                            borderRadius: '8px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                          }}
                          title="Eliminar acompañante"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      {errorCampo ? (
                        <span className="form-error-text" style={{ fontSize: '10.5px' }}>
                          <AlertCircle size={12} /> {errorCampo.message}
                        </span>
                      ) : alertaAcompanante?.yaTiene ? (
                        <span className="form-error-text" style={{ fontSize: '11px', fontWeight: 700 }}>
                          <AlertCircle size={12} /> {alertaAcompanante.mensaje}
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 5. ORIGEN Y NOTAS (origen_id y notas) */}
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 2fr', gap: '12px' }}>
              <div className="form-group">
                <label className="form-label">Origen de la Reserva</label>
                <select className="form-select" {...register('origenReserva')}>
                  <option value="MANUAL">Asignación Manual</option>
                  <option value="APP_UNIVERSIDAD">App UTP Móvil (Simulada)</option>
                  <option value="LISTA_ESPERA_AUTO">Lista de Espera Auto</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Notas / Finalidad de Estudio</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Ej: Trabajo final, sustentación, etc."
                  {...register('notas')}
                />
              </div>
            </div>

          </div>

          {/* Footer del Modal */}
          <div className="modal-footer">
            <button type="button" className="severity-filter-btn" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-utp-primary"
              disabled={!isValid || isSubmitting || validacionTitular.tieneReserva || algunAcompananteInvalido}
              style={{
                opacity: (!isValid || isSubmitting || validacionTitular.tieneReserva || algunAcompananteInvalido) ? 0.6 : 1,
                cursor: (!isValid || isSubmitting || validacionTitular.tieneReserva || algunAcompananteInvalido) ? 'not-allowed' : 'pointer'
              }}
              title={
                validacionTitular.tieneReserva
                  ? 'El alumno ya cuenta con una reserva para hoy (Límite 1 por día)'
                  : algunAcompananteInvalido
                    ? 'Uno de los acompañantes ya cuenta con reserva o código duplicado'
                    : 'Confirmar y registrar reserva'
              }
            >
              Confirmar y Registrar Reserva
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
