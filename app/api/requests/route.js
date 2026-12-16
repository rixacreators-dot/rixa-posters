import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';
import { REQUEST_STATUS_MAP } from '@/lib/request-config';
import {
  buildPosterRequestCreateData,
  createPosterRequestSchema,
  generateUniqueRequestNumber,
} from '@/lib/request-helpers';
import { sendPortalNotification } from '@/lib/notifications';

const VALID_STATUSES = new Set(Object.keys(REQUEST_STATUS_MAP));

export async function GET(request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const scope = searchParams.get('scope') || 'mine';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const limit = Math.min(50, Math.max(1, Number(searchParams.get('limit')) || 15));
  const search = (searchParams.get('search') || '').trim();
  const schoolId = searchParams.get('schoolId') || '';
  const departmentId = searchParams.get('departmentId') || '';
  const categorySlug = searchParams.get('categorySlug') || '';
  const status = searchParams.get('status') || '';
  const assignedDesignerId = searchParams.get('assignedDesignerId') || '';
  const dateFrom = searchParams.get('dateFrom') || '';
  const dateTo = searchParams.get('dateTo') || '';
  const sortBy = searchParams.get('sortBy') || 'submittedAt_desc';

  const where = {};
  if (scope !== 'all' || user.role !== 'ADMIN') {
    where.requesterId = user.id;
  }

  if (schoolId) where.schoolId = schoolId;
  if (departmentId) where.departmentId = departmentId;
  if (categorySlug) where.categorySlug = categorySlug;
  if (assignedDesignerId) {
    where.assignedDesignerId = assignedDesignerId === 'unassigned' ? null : assignedDesignerId;
  }

  if (status) {
    if (status === 'IN_PROGRESS_GROUP') {
      where.status = { in: ['UNDER_REVIEW', 'NEED_MORE_INFO', 'IN_DESIGN', 'REVISION_REQUESTED'] };
    } else if (status === 'PENDING_GROUP') {
      where.status = { in: ['SUBMITTED', 'UNDER_REVIEW', 'NEED_MORE_INFO'] };
    } else if (VALID_STATUSES.has(status)) {
      where.status = status;
    }
  }

  if (dateFrom || dateTo) {
    where.submittedAt = {};
    if (dateFrom) {
      const from = new Date(dateFrom);
      if (!Number.isNaN(from.getTime())) where.submittedAt.gte = from;
    }
    if (dateTo) {
      const to = new Date(dateTo);
      if (!Number.isNaN(to.getTime())) {
        to.setHours(23, 59, 59, 999);
        where.submittedAt.lte = to;
      }
    }
  }

  if (search) {
    where.OR = [
      { requestNumber: { contains: search, mode: 'insensitive' } },
      { posterTitle: { contains: search, mode: 'insensitive' } },
      { eventName: { contains: search, mode: 'insensitive' } },
      { requester: { name: { contains: search, mode: 'insensitive' } } },
      { requester: { email: { contains: search, mode: 'insensitive' } } },
    ];
  }

  let orderBy = [{ submittedAt: 'desc' }];
  if (sortBy === 'submittedAt_asc') orderBy = [{ submittedAt: 'asc' }];
  else if (sortBy === 'eventDate_asc') orderBy = [{ eventDate: 'asc' }, { submittedAt: 'desc' }];
  else if (sortBy === 'eventDate_desc') orderBy = [{ eventDate: 'desc' }, { submittedAt: 'desc' }];

  try {
    const [total, requests] = await Promise.all([
      prisma.posterRequest.count({ where }),
      prisma.posterRequest.findMany({
        where,
        select: {
          id: true,
          requestNumber: true,
          posterTitle: true,
          eventName: true,
          category: true,
          categorySlug: true,
          purpose: true,
          status: true,
          requestingFor: true,
          eventDate: true,
          submittedAt: true,
          completedAt: true,
          currentDeliverableVersion: true,
          updatedAt: true,
          school: { select: { id: true, name: true, code: true } },
          department: { select: { id: true, name: true, code: true } },
          requester: { select: { id: true, name: true, email: true, role: true } },
          assignedDesigner: { select: { id: true, name: true, email: true } },
          _count: { select: { attachments: true, deliverables: true, revisions: true } },
        },
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return NextResponse.json({
      requests,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to load requests.' }, { status: 500 });
  }
}

export async function POST(request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createPosterRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid poster request data.' },
        { status: 400 }
      );
    }

    const [school, department] = await Promise.all([
      prisma.school.findFirst({ where: { id: parsed.data.schoolId, isActive: true } }),
      prisma.department.findFirst({
        where: { id: parsed.data.departmentId, schoolId: parsed.data.schoolId, isActive: true },
      }),
    ]);

    if (!school) {
      return NextResponse.json({ error: 'Selected school was not found or is inactive.' }, { status: 400 });
    }
    if (!department) {
      return NextResponse.json(
        { error: 'Selected department does not belong to the chosen school.' },
        { status: 400 }
      );
    }

    const createData = buildPosterRequestCreateData({
      parsed: parsed.data,
      userId: user.id,
      school,
      department,
    });

    const created = await prisma.$transaction(async (tx) => {
      const requestNumber = await generateUniqueRequestNumber(tx);

      const posterRequest = await tx.posterRequest.create({
        data: {
          ...createData,
          requestNumber,
          attachments:
            parsed.data.attachments.length > 0
              ? {
                  create: parsed.data.attachments.map((att) => ({
                    uploadedById: user.id,
                    category: att.category,
                    fileName: att.fileName,
                    mimeType: att.mimeType,
                    fileSize: att.fileSize,
                    width: att.width || null,
                    height: att.height || null,
                    storageProvider: att.storageProvider,
                    storageKey: att.storageKey,
                    resourceType: att.resourceType,
                    deliveryType: att.deliveryType,
                  })),
                }
              : undefined,
          statusHistory: {
            create: {
              actorId: user.id,
              eventType: 'REQUEST_SUBMITTED',
              fromStatus: null,
              toStatus: 'SUBMITTED',
              title: 'Poster request submitted',
              description: `${user.name} (${user.role}) submitted request for ${department.name}, ${school.name}.`,
            },
          },
        },
        include: {
          school: { select: { id: true, name: true, code: true } },
          department: { select: { id: true, name: true, code: true } },
          requester: { select: { id: true, name: true, email: true, role: true } },
          attachments: true,
        },
      });

      return posterRequest;
    });

    await sendPortalNotification({
      to: user.email,
      subject: `[RIXA Posters] Request Submitted: ${created.requestNumber}`,
      heading: 'Your poster request has been submitted successfully!',
      requestNumber: created.requestNumber,
      requestId: created.id,
      bodyLines: [
        `Poster Title: ${created.posterTitle}`,
        `Category: ${created.category} (${created.purpose})`,
        `Department: ${created.department.name} — ${created.school.name}`,
        'Our RIXA design team will review your requirements and update the poster status here.',
      ],
    });

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to submit poster request.' },
      { status: 500 }
    );
  }
}
