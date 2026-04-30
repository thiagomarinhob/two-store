import { z } from 'zod';

export const slugSchema = z
  .string()
  .min(3, 'Slug deve ter pelo menos 3 caracteres')
  .regex(/^[a-z0-9-]+$/, 'Slug deve conter apenas letras minúsculas, números e hífens');

export const registerTenantSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  slug: slugSchema,
  email: z.string().email('E-mail inválido'),
  password: z.string().min(8, 'Senha deve ter pelo menos 8 caracteres'),
  planId: z.string().uuid('ID do plano inválido'),
});

export type RegisterTenantInput = z.infer<typeof registerTenantSchema>;
