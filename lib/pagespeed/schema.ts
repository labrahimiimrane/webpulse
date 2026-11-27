import { z } from "zod";

// PSI v5 response envelope. Loose objects let unknown fields through; the report
// modules validate the parts they read. Null scores stay null.

const categorySchema = z.looseObject({
  id: z.string(),
  title: z.string(),
  score: z.number().nullable(),
});

const auditSchema = z.looseObject({
  id: z.string(),
  title: z.string(),
  description: z.string().optional(),
  score: z.number().nullable().optional(),
  scoreDisplayMode: z.string().optional(),
  displayValue: z.string().optional(),
  numericValue: z.number().optional(),
  details: z.unknown().optional(),
});

export const psiResponseSchema = z.looseObject({
  id: z.string(),
  analysisUTCTimestamp: z.string(),
  loadingExperience: z.looseObject({}).optional(),
  lighthouseResult: z.looseObject({
    requestedUrl: z.string(),
    finalUrl: z.string().optional(),
    finalDisplayedUrl: z.string().optional(),
    mainDocumentUrl: z.string().optional(),
    lighthouseVersion: z.string(),
    fetchTime: z.string(),
    runtimeError: z.looseObject({ code: z.string(), message: z.string().optional() }).optional(),
    categories: z.record(z.string(), categorySchema),
    audits: z.record(z.string(), auditSchema),
  }),
});

export type PsiResponse = z.infer<typeof psiResponseSchema>;
export type PsiCategory = z.infer<typeof categorySchema>;
export type PsiAudit = z.infer<typeof auditSchema>;
