import { z } from 'zod';
import { codigoUTPSchema, nombreCompletoSchema } from './reservaSchema';

// Esquema para Inicio de Sesión
export const loginSchema = z.object({
  identificador: z
    .string({ required_error: 'Ingresa tu código o correo institucional' })
    .trim()
    .min(1, 'El código o correo institucional es obligatorio'),
  contrasena: z
    .string({ required_error: 'Ingresa tu contraseña' })
    .min(1, 'La contraseña es obligatoria'),
  recordarme: z.boolean().default(true),
});

// Esquema para Código Institucional de Personal (admite ADM001, OP001 o formato UTP con U)
export const codigoPersonalSchema = z
  .string({ required_error: 'El código institucional es obligatorio' })
  .trim()
  .min(3, 'El código debe tener al menos 3 caracteres')
  .max(20, 'Máximo 20 caracteres')
  .regex(/^[a-zA-Z0-9_-]+$/, 'Código inválido (solo letras, números y guiones)');

// Esquema para Crear / Editar Usuario del Personal Administrativo / Operativo
export const usuarioFormSchema = z.object({
  codigo_institucional: codigoPersonalSchema,
  nombre_completo: nombreCompletoSchema,
  correo: z
    .string({ required_error: 'El correo es obligatorio' })
    .email('Correo inválido')
    .regex(/^[a-zA-Z0-9._%+-]+@utp\.edu\.pe$/i, 'Debe ser un correo institucional (@utp.edu.pe)'),
  rol: z.enum(['ADMINISTRADOR', 'BIBLIOTECARIO', 'OPERADOR', 'SUPERVISOR', 'RECEPCION_BIBLIOTECA'], {
    required_error: 'Selecciona un rol de personal institucional',
  }),
  departamento: z.string().min(1, 'Ingresa el departamento o área administrativa'),
  telefono: z.string().regex(/^[0-9]{9}$/, 'El teléfono debe tener 9 dígitos').optional().or(z.literal('')),
  estado: z.enum(['ACTIVO', 'INACTIVO', 'SUSPENDIDO']).default('ACTIVO'),
  password: z
    .string()
    .min(6, 'La contraseña debe tener al menos 6 caracteres')
    .optional()
    .or(z.literal('')),
});
