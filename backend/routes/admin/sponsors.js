import { Router } from 'express';
import { Sponsor } from '../../models/Sponsor.js';
import { SPONSOR_CATEGORIES } from '../../config/constants.js';
import { crud } from '../../utils/crud.js';

const router = Router();
const h = crud(Sponsor, {
  fields: ['name', 'description', 'logo', 'icon', 'logoFill', 'stripFullLogo', 'website', 'socials', 'category', 'order', 'active'],
  searchFields: ['name', 'description'],
  filterFields: ['category', 'active'],
  sortable: ['order', 'name', 'category', 'createdAt'],
  defaultSort: { order: 1, name: 1 },
  imageFields: ['logo', 'icon'],
});

router.get('/categories', (req, res) => res.json(SPONSOR_CATEGORIES));
router.patch('/reorder', h.reorder);
router.get('/', h.list);
router.post('/', h.create);
router.get('/:id', h.get);
router.put('/:id', h.update);
router.delete('/:id', h.remove);

export default router;
