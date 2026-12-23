import { z } from 'zod';

export const PROJECT_TYPES = ['RESIDENTIAL', 'COMMERCIAL', 'INTERIOR', 'PLANNING', 'OTHER'] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

const trimmed = (max: number) => z.string().trim().max(max);

/** Single source of truth for enquiry validation (client + server). */
export const enquirySchema = z.object({
  name: trimmed(120).min(2, 'Please enter your name'),
  phone: trimmed(24)
    .min(7, 'Please enter a phone number')
    .regex(/^[+()\-\s\d]{7,24}$/, 'Use digits, spaces, + ( ) or -'),
  email: trimmed(160).email('Please enter a valid email').or(z.literal('')).default(''),
  city: trimmed(80).default(''),
  projectType: z.enum(PROJECT_TYPES).default('RESIDENTIAL'),
  message: trimmed(2000).default(''),
  /** honeypot — real visitors never fill this */
  company: z.string().max(0).optional().or(z.literal('')),
});

export type EnquiryInput = z.input<typeof enquirySchema>;
export type Enquiry = z.output<typeof enquirySchema>;

export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const k = String(issue.path[0] ?? 'form');
    if (!out[k]) out[k] = issue.message;
  }
  return out;
}
