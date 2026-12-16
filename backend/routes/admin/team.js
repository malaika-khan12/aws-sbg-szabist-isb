import { Router } from 'express';
import { TeamMember } from '../../models/TeamMember.js';
import { TEAM_CATEGORIES } from '../../config/constants.js';
import { crud } from '../../utils/crud.js';
import { TeamLog } from '../../models/TeamLog.js';
import { retireSlugs } from '../../models/RetiredSlug.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

const CAT = Object.fromEntries(TEAM_CATEGORIES);
const TRACKED = [
  ['name', 'Name'], ['designation', 'Designation'], ['category', 'Group', (v) => CAT[v] || v],
  ['department', 'Department'], ['order', 'Display order'], ['active', 'Status', (v) => (v === false ? 'Hidden' : 'Active')],
  ['linkedin', 'LinkedIn'], ['github', 'GitHub'], ['bio', 'Bio'], ['photo', 'Photo', (v) => (v?.url ? 'photo set' : 'no photo')],
];
const show = (fmt, v) => String(fmt ? fmt(v) : (v ?? '')).slice(0, 200);

async function logChange({ req, action, before, after }) {
  if (action === 'deleted') await retireSlugs(before); // their old QR codes must never open someone else's page
  const changes = action === 'updated'
    ? TRACKED.flatMap(([f, label, fmt]) => {
        const a = show(fmt, before?.[f]); const b = show(fmt, after?.[f]);
        return a === b ? [] : [{ field: label, from: a, to: b }];
      })
    : [];
  if (action === 'updated' && changes.length === 0) return;
  const doc = after || before;
  const by = { id: req.admin._id, name: req.admin.name, email: req.admin.email };
  await TeamLog.create({ action, member: { id: doc._id, name: doc.name }, by, changes });
  if (after) await after.constructor.updateOne({ _id: after._id }, { $set: { lastChange: { at: new Date(), by: req.admin.name } } });
}

const router = Router();
const h = crud(TeamMember, {
  fields: ['name', 'designation', 'category', 'department', 'bio', 'photo', 'linkedin', 'github', 'order', 'active'],
  searchFields: ['name', 'designation', 'department'],
  filterFields: ['category', 'active', 'department'],
  filterAliases: { category: { leadership: ['lead', 'vice_president'] } },
  sortable: ['order', 'name', 'category', 'createdAt'],
  defaultSort: { category: 1, order: 1, name: 1 },
  // the website's team order (Leadership, Technical, ...); President and VP & Executive are one Leadership team, and pages break between teams
  rank: { field: 'category', order: TEAM_CATEGORIES.map(([c]) => c), then: { order: 1, name: 1 }, group: { lead: 'leadership', vice_president: 'leadership' } },
  imageFields: ['photo', 'photo.original', 'card.photo'], // a deleted member's card photo is cleaned up too
  onChange: logChange,
});

// Change history: GET /activity?member=<id>&limit=30
router.get('/activity', asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 30, 200);
  const filter = typeof req.query.member === 'string' && /^[a-f0-9]{24}$/i.test(req.query.member) ? { 'member.id': req.query.member } : {};
  res.json(await TeamLog.find(filter).sort({ at: -1 }).limit(limit).lean());
}));
router.get('/categories', (req, res) => res.json(TEAM_CATEGORIES.map(([value, label]) => ({ value, label }))));
router.patch('/reorder', h.reorder);
router.get('/', h.list);
router.post('/', h.create);
router.get('/:id', h.get);
router.put('/:id', h.update);
router.delete('/:id', h.remove);

export default router;
