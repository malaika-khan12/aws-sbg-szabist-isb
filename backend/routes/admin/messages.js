import { Router } from 'express';
import { Message } from '../../models/Message.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { crud } from '../../utils/crud.js';

const router = Router();
const h = crud(Message, {
  fields: ['status'], // admins may only change the status — content is immutable
  searchFields: ['name', 'email', 'subject', 'message', 'organization'],
  filterFields: ['type', 'status'],
  sortable: ['createdAt'],
});

router.get('/counts', asyncHandler(async (req, res) => {
  const rows = await Message.aggregate([{ $group: { _id: { type: '$type', status: '$status' }, count: { $sum: 1 } } }]);
  const out = { total: 0, unread: 0, byType: {} };
  rows.forEach(({ _id, count }) => {
    out.total += count;
    if (_id.status === 'unread') out.unread += count;
    out.byType[_id.type] = (out.byType[_id.type] || 0) + count;
  });
  res.json(out);
}));
router.get('/', h.list);
router.get('/:id', h.get);
router.patch('/:id', h.update); // { status: 'read' | 'replied' | 'unread' }
router.delete('/:id', h.remove);

export default router;
