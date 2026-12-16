import { z } from 'zod';
import { getCategoryConfig, slugify } from './request-config.js';

export function cleanOptionalText(val, max = 2000) {
  if (val === null || val === undefined) return null;
  const trimmed = String(val).trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

export const guestEntrySchema = z.object({
  roleType: z.enum(['Chief Guest', 'Guest of Honour']).default('Chief Guest'),
  name: z.string().trim().min(1).max(160),
  designation: z.string().trim().max(180).optional().default(''),
  institution: z.string().trim().max(200).optional().default(''),
});

export const coordinatorEntrySchema = z.object({
  roleType: z.enum(['Convenor', 'Co-Convenor', 'Staff Coordinator']).default('Staff Coordinator'),
  name: z.string().trim().min(1).max(160),
  designation: z.string().trim().max(180).optional().default(''),
  contact: z.string().trim().max(80).optional().default(''),
});

export const attachmentMetaSchema = z.object({
  category: z.enum([
    'STUDENT_PHOTO',
    'STAFF_PHOTO',
    'CHIEF_GUEST_PHOTO',
    'LOGO',
    'DEPARTMENT_LOGO',
    'COLLEGE_LOGO',
    'SIGNATURE',
    'SUPPORTING_DOCUMENT',
    'REFERENCE_IMAGE',
    'OTHER',
  ]),
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.string().trim().min(1).max(120),
  fileSize: z.number().int().positive(),
  width: z.number().int().positive().nullable().optional(),
  height: z.number().int().positive().nullable().optional(),
  storageProvider: z.string().trim().min(1).max(40),
  storageKey: z.string().trim().min(1).max(400),
  resourceType: z.string().trim().min(1).max(30).default('image'),
  deliveryType: z.string().trim().min(1).max(30).default('authenticated'),
});

export const createPosterRequestSchema = z
  .object({
    schoolId: z.string().trim().min(1, 'Please select a School.'),
    departmentId: z.string().trim().min(1, 'Please select a Department.'),
    requestingFor: z.enum([
      'INDIVIDUAL_STAFF',
      'DEPARTMENT',
      'STUDENT',
      'STUDENT_GROUP_CLUB',
      'COLLEGE_INSTITUTION',
    ]),
    targetName: z.string().trim().max(180).optional().nullable(),
    targetContact: z.string().trim().max(120).optional().nullable(),

    categorySlug: z.string().trim().min(1, 'Please select a Poster Category.'),
    purpose: z.string().trim().min(1, 'Please select the Purpose of Poster.').max(180),
    customPurpose: z.string().trim().max(500).optional().nullable(),

    posterTitle: z.string().trim().min(2, 'Poster Title is required.').max(220),
    eventName: z.string().trim().max(220).optional().nullable(),
    mainHeading: z.string().trim().max(220).optional().nullable(),
    description: z.string().trim().max(4000).optional().nullable(),

    eventDate: z.string().trim().max(40).optional().nullable(),
    startTime: z.string().trim().max(40).optional().nullable(),
    endTime: z.string().trim().max(40).optional().nullable(),
    venue: z.string().trim().max(260).optional().nullable(),

    contactNumber: z.string().trim().max(80).optional().nullable(),
    registrationLink: z
      .string()
      .trim()
      .max(500)
      .optional()
      .nullable()
      .refine(
        (v) => !v || /^https?:\/\/.+/i.test(v),
        'Registration link must start with http:// or https://'
      ),
    otherImportantInfo: z.string().trim().max(2000).optional().nullable(),

    guestsData: z.array(guestEntrySchema).max(20).optional().default([]),
    coordinatorsData: z.array(coordinatorEntrySchema).max(20).optional().default([]),
    extraDetails: z.record(z.any()).optional().default({}),
    additionalInstructions: z.string().trim().max(3000).optional().nullable(),

    attachments: z.array(attachmentMetaSchema).max(30).optional().default([]),
  })
  .superRefine((data, ctx) => {
    const needsTarget = ['INDIVIDUAL_STAFF', 'STUDENT', 'STUDENT_GROUP_CLUB'].includes(
      data.requestingFor
    );
    if (needsTarget && !cleanOptionalText(data.targetName)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['targetName'],
        message: 'Please provide the name of the person or group you are requesting for.',
      });
    }

    if (data.purpose === 'Other' && !cleanOptionalText(data.customPurpose)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['customPurpose'],
        message: 'Please describe the custom purpose for this poster.',
      });
    }

    const catCfg = getCategoryConfig(data.categorySlug);
    if (catCfg.sections.eventScheduleRequired && !cleanOptionalText(data.eventDate)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['eventDate'],
        message: `Event Date is required for ${catCfg.name}.`,
      });
    }
    if (catCfg.sections.venueRequired && !cleanOptionalText(data.venue)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['venue'],
        message: `Venue is required for ${catCfg.name}.`,
      });
    }
    if (catCfg.sections.eventScheduleRequired && !cleanOptionalText(data.eventName)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['eventName'],
        message: `Event Name is required for ${catCfg.name}.`,
      });
    }
  });

export function buildPosterRequestCreateData({ parsed, userId, school, department }) {
  const catCfg = getCategoryConfig(parsed.categorySlug);
  const parsedDate = parsed.eventDate ? new Date(parsed.eventDate) : null;
  const validEventDate =
    parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : null;

  return {
    requesterId: userId,
    schoolId: school.id,
    departmentId: department.id,
    requestingFor: parsed.requestingFor,
    targetName: cleanOptionalText(parsed.targetName, 180),
    targetContact: cleanOptionalText(parsed.targetContact, 120),
    category: catCfg.name,
    categorySlug: catCfg.slug,
    purpose: parsed.purpose,
    purposeSlug: slugify(parsed.purpose) || 'other',
    customPurpose: cleanOptionalText(parsed.customPurpose, 500),
    posterTitle: parsed.posterTitle.trim(),
    eventName: cleanOptionalText(parsed.eventName, 220),
    mainHeading: cleanOptionalText(parsed.mainHeading, 220),
    description: cleanOptionalText(parsed.description, 4000),
    eventDate: validEventDate,
    startTime: cleanOptionalText(parsed.startTime, 40),
    endTime: cleanOptionalText(parsed.endTime, 40),
    venue: cleanOptionalText(parsed.venue, 260),
    contactNumber: cleanOptionalText(parsed.contactNumber, 80),
    registrationLink: cleanOptionalText(parsed.registrationLink, 500),
    otherImportantInfo: cleanOptionalText(parsed.otherImportantInfo, 2000),
    guestsData: parsed.guestsData || [],
    coordinatorsData: parsed.coordinatorsData || [],
    extraDetails: parsed.extraDetails || {},
    additionalInstructions: cleanOptionalText(parsed.additionalInstructions, 3000),
    status: 'SUBMITTED',
  };
}

/**
 * Generates a unique, human-friendly Request ID like RIXA-2026-0001 inside a Prisma transaction.
 */
export async function generateUniqueRequestNumber(tx) {
  const year = new Date().getFullYear();
  const counter = await tx.requestCounter.upsert({
    where: { year },
    update: { lastSeq: { increment: 1 } },
    create: { year, lastSeq: 1 },
  });
  const padded = String(counter.lastSeq).padStart(4, '0');
  return `RIXA-${year}-${padded}`;
}
