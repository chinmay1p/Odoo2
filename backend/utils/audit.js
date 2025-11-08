import { getPrisma } from './db.js';

export async function recordAudit({ userId, action, entityType, entityId, metadata, ip }) {
  try {
  const prisma = await getPrisma();
    await prisma.auditLog.create({
      data: { userId: userId || null, action, entityType, entityId, metadata, ip },
    });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('Audit log error', e.message);
  }
}

export function auditLogger(req, res, next) {
  res.on('finish', () => {
    // Basic audit for mutating requests
    const mutating = ['POST', 'PUT', 'PATCH', 'DELETE'];
    if (!mutating.includes(req.method)) return;
    const userId = req.user?.id;
    const entityType = req.baseUrl || req.path;
    const entityId = req.params?.id || null;
    recordAudit({
      userId,
      action: `${req.method} ${req.originalUrl}`,
      entityType,
      entityId,
      metadata: { body: req.body },
      ip: req.ip,
    });
  });
  next();
}
