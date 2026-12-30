import crypto from 'node:crypto';
import { Router } from 'express';
import { CreateInvoiceSchema, UpdateInvoiceStatusSchema } from '@caresync/shared';
import { prisma } from '../db/client.js';
import { serializeInvoice } from '../lib/serializers.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.js';

export const billingRouter = Router();
billingRouter.use(requireAuth);
billingRouter.use(requireRole('ADMIN', 'MEDICAL_VA'));

billingRouter.get('/invoices', async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' && req.query.status !== 'ALL' ? req.query.status : undefined;
    const rows = await prisma.billingInvoice.findMany({
      where: status ? { status } : undefined,
      include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ invoices: rows.map(serializeInvoice) });
  } catch (err) {
    next(err);
  }
});

billingRouter.post('/invoices', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = CreateInvoiceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid invoice payload.', details: parsed.error.flatten() });
      return;
    }

    const patient = await prisma.patient.findUnique({ where: { id: parsed.data.patientId } });
    if (!patient) {
      res.status(404).json({ error: 'Patient record not found.' });
      return;
    }

    const count = await prisma.billingInvoice.count();
    const claimRef =
      parsed.data.status === 'INSURANCE_PENDING' ? `CLM-${95100 + count}` : null;

    const invoice = await prisma.billingInvoice.create({
      data: {
        id: `inv-${crypto.randomUUID()}`,
        invoiceNumber: `INV-2026-${8806 + count}`,
        patientId: patient.id,
        serviceDescription: parsed.data.serviceDescription,
        cptCode: parsed.data.cptCode.toUpperCase(),
        icd10Code: parsed.data.icd10Code.toUpperCase(),
        payerName: parsed.data.payerName,
        amount: parsed.data.amount,
        copay: parsed.data.copay,
        status: parsed.data.status,
        claimReference: claimRef,
        dueDate: parsed.data.dueDate,
        paidAt: parsed.data.status === 'PAID' ? new Date() : null,
        facilityId: req.user!.facilityId,
      },
      include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
    });

    await recordAuditLog({
      actor: req.user!,
      action: 'INVOICE_CREATED',
      entityType: 'BILLING',
      entityId: invoice.id,
      summary: `Created invoice ${invoice.invoiceNumber} ($${invoice.amount.toFixed(2)}) for ${patient.mrn}.`,
    });

    res.status(201).json({ invoice: serializeInvoice(invoice) });
  } catch (err) {
    next(err);
  }
});

billingRouter.patch('/invoices/:id/status', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = UpdateInvoiceStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid invoice status payload.' });
      return;
    }

    const existing = await prisma.billingInvoice.findUnique({
      where: { id: String(req.params.id) },
      include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
    });
    if (!existing) {
      res.status(404).json({ error: 'Invoice not found.' });
      return;
    }

    const updated = await prisma.billingInvoice.update({
      where: { id: existing.id },
      data: {
        status: parsed.data.status,
        claimReference:
          parsed.data.claimReference ??
          (parsed.data.status === 'INSURANCE_PENDING' && !existing.claimReference
            ? `CLM-${Math.floor(95200 + Math.random() * 700)}`
            : existing.claimReference),
        paidAt: parsed.data.status === 'PAID' ? new Date() : existing.paidAt,
      },
      include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
    });

    await recordAuditLog({
      actor: req.user!,
      action: 'INVOICE_UPDATED',
      entityType: 'BILLING',
      entityId: updated.id,
      summary: `Updated invoice ${updated.invoiceNumber} to ${updated.status}.`,
    });

    res.json({ invoice: serializeInvoice(updated) });
  } catch (err) {
    next(err);
  }
});

