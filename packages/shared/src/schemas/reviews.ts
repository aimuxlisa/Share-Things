import { z } from 'zod';

export const createReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  text: z.string().trim().max(2000).optional(),
  photos: z.array(z.url()).max(6).default([]),
});

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
