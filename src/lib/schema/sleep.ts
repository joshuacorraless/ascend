import { z } from 'zod';
import { baseEntityShape, localDateSchema } from './common';

const clockTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'hora inválida (HH:mm)');

/**
 * Una noche de sueño. `localDate` es el día en que despertaste, así cada noche
 * cuenta para la mañana siguiente y hay un único registro por día.
 */
export const sleepEntrySchema = z
  .object({
    ...baseEntityShape,
    localDate: localDateSchema,
    bedtime: clockTimeSchema,
    wakeTime: clockTimeSchema,
  })
  .refine((e) => e.bedtime !== e.wakeTime, {
    message: 'la hora de dormir y de despertar no pueden ser iguales',
    path: ['wakeTime'],
  });
export type SleepEntry = z.infer<typeof sleepEntrySchema>;
