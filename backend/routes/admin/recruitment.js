import { Router } from 'express';
import { z } from 'zod';
import { Application } from '../../models/Application.js';
import { Position } from '../../models/Position.js';
import { Settings } from '../../models/Settings.js';
import { APPLICATION_STATUSES } from '../../config/constants.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { AppError } from '../../utils/AppError.js';
import { and, escapeRegex, paginate, searchFilter, sortParam, str } from '../../utils/query.js';
import { sendCSV, toCSV } from '../../utils/csv.js';
import { crud } from '../../utils/crud.js';

const router = Router();

// ---- Recruitment on/off, deadline, announcement ----
router.get('/status', asyncHandler(async (req, res) => {
  const s = await Settings.getMain();
  const byStatus = await Application.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
  const { open, deadline } = s.recruitment;
  res.json({
    ...s.recruitment.toObject(),
    effectiveOpen: !!open && (!deadline || deadline > new Date()),
    applications: Object.fromEntries(byStatus.map((b) => [b._id, b.count])),
  });
}));

router.patch('/status', asyncHandler(async (req, res) => {
  const body = z.object({
    open: z.boolean().optional(),
    deadline: z.union([z.string().datetime({ offset: true }), z.string().regex(/^\d{4}-\d{2}-\d{2}/), z.null(), z.literal('')]).optional(),
    announcement: z.string().max(2000).optional(),
  }).parse(req.body);
  const $set = {};
  if (body.open !== undefined) $set['recruitment.open'] = body.open;
  if (body.announcement !== undefined) $set['recruitment.announcement'] = body.announcement;
  if (body.deadline !== undefined) $set['recruitment.deadline'] = body.deadline || null;
  if (!Object.keys($set).length) throw new AppError('Nothing to update', 400);
  const s = await Settings.findOneAndUpdate({ key: 'main' }, { $set }, { new: true, upsert: true });
  res.json(s.recruitment);
}));

// ---- Positions ----
const pos = crud(Position, {
  fields: ['title', 'department', 'description', 'requirements', 'openings', 'active', 'order'],
  searchFields: ['title', 'department'], filterFields: ['active'], sortable: ['order', 'title', 'createdAt'], defaultSort: { order: 1, title: 1 },
});
router.patch('/positions/reorder', pos.reorder);
router.get('/positions', pos.list);
router.post('/positions', pos.create);
router.get('/positions/:id', pos.get);
router.put('/positions/:id', pos.update);
router.delete('/positions/:id', asyncHandler(async (req, res, next) => {
  if (await Application.exists({ position: req.params.id })) {
    throw new AppError('This position has applications. Deactivate it instead of deleting.', 409);
  }
  return pos.remove(req, res, next);
}));

// ---- Applications ----
function buildFilter(q) {
  const exact = {};
  ['position', 'status'].forEach((f) => { const v = str(q[f]); if (v) exact[f] = v; });
  ['department', 'semester'].forEach((f) => { const v = str(q[f]); if (v) exact[f] = new RegExp(`^${escapeRegex(v)}$`, 'i'); });
  return and(exact, searchFilter(q.q, ['name', 'email', 'universityId']));
}

router.get('/applications', asyncHandler(async (req, res) => {
  res.json(await paginate(Application, buildFilter(req.query), req.query, {
    sort: sortParam(req.query, ['createdAt', 'name', 'status'], { createdAt: -1 }), populate: { path: 'position', select: 'title' },
  }));
}));

router.get('/applications/export', asyncHandler(async (req, res) => {
  const rows = await Application.find(buildFilter(req.query)).sort({ createdAt: 1 }).limit(20000).populate('position', 'title').lean();
  const csv = toCSV(rows, [
    { header: 'Position', value: (r) => r.position?.title }, { header: 'Status', value: (r) => r.status },
    { header: 'Name', value: (r) => r.name }, { header: 'Email', value: (r) => r.email },
    { header: 'University ID', value: (r) => r.universityId }, { header: 'Department', value: (r) => r.department },
    { header: 'Semester', value: (r) => r.semester }, { header: 'Phone', value: (r) => r.phone },
    { header: 'LinkedIn', value: (r) => r.linkedin }, { header: 'GitHub', value: (r) => r.github },
    { header: 'Portfolio', value: (r) => r.portfolioUrl }, { header: 'Why join', value: (r) => r.whyJoin },
    { header: 'Experience', value: (r) => r.experience }, { header: 'Notes', value: (r) => r.notes },
    { header: 'Applied at', value: (r) => r.createdAt },
  ]);
  res.locals.activity = { summary: `${rows.length} row${rows.length === 1 ? '' : 's'}` };
  sendCSV(res, `applications-${new Date().toISOString().slice(0, 10)}.csv`, csv);
}));

router.get('/applications/:id', asyncHandler(async (req, res) => {
  const a = await Application.findById(req.params.id).populate('position', 'title department');
  if (!a) throw new AppError('Application not found', 404);
  res.json(a);
}));

router.patch('/applications/:id', asyncHandler(async (req, res) => {
  const body = z.object({ status: z.enum(APPLICATION_STATUSES).optional(), notes: z.string().max(5000).optional() }).parse(req.body);
  const a = await Application.findById(req.params.id);
  if (!a) throw new AppError('Application not found', 404);
  if (body.notes !== undefined) a.notes = body.notes;
  if (body.status && body.status !== a.status) {
    a.status = body.status;
    a.history.push({ status: body.status, by: req.admin.email });
  }
  await a.save();
  res.json(a);
}));

router.delete('/applications/:id', asyncHandler(async (req, res) => {
  if (!(await Application.findByIdAndDelete(req.params.id))) throw new AppError('Application not found', 404);
  res.json({ deleted: true });
}));

export default router;
