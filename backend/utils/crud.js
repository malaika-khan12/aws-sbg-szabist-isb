import { asyncHandler } from './asyncHandler.js';
import { AppError } from './AppError.js';
import { and, pageParams, paginate, pick, searchFilter, sortParam, str } from './query.js';
import { assertSafeUrls } from './safeUrl.js';
import { releaseImages } from '../services/media.js';

/**
 * Generic admin CRUD handlers.
 * opts: fields (writable), searchFields, filterFields (exact-match query filters),
 *       sortable, defaultSort, imageFields (fields holding {url, publicId}), populate,
 *       rank: { field, order: [...values], then: {sort}, group: {value: groupName} }: the default order follows a fixed
 *       list of values for one field, and pages break between groups (values sharing a group name count as one)
 */
export function crud(Model, opts) {
  const { fields, searchFields = [], filterFields = [], filterAliases = {}, sortable = ['createdAt'], defaultSort = { createdAt: -1 }, imageFields = [], populate, onChange, rank } = opts;

  const idsOf = (doc) => imageFields.map((f) => f.split('.').reduce((o, k) => o?.[k], doc)?.publicId); // 'card.photo' works too

  const buildFilter = (q) => {
    const exact = {};
    filterFields.forEach((f) => {
      const v = str(q[f]);
      if (v === undefined) return;
      const alias = filterAliases[f]?.[v]; // e.g. category=leadership covers several groups
      exact[f] = alias ? { $in: alias } : v === 'true' ? true : v === 'false' ? false : v;
    });
    return and(exact, searchFilter(q.q, searchFields));
  };

  return {
    list: asyncHandler(async (req, res) => {
      if (rank && !str(req.query.sort)) { // default order: by the position of each value in rank.order
        const { page, limit } = pageParams(req.query);
        const pos = { $indexOfArray: [rank.order, `$${rank.field}`] };
        const all = await Model.aggregate([
          { $match: buildFilter(req.query) },
          { $addFields: { _rank: { $cond: [{ $lt: [pos, 0] }, rank.order.length, pos] } } },
          { $sort: { _rank: 1, ...rank.then, _id: 1 } }, { $project: { _rank: 0 } },
        ]);
        // Pages break between groups, so a group that fits on one page is never split across two.
        // A page holds whole groups up to `limit` people; only a group bigger than a page spans pages.
        const groupOf = (d) => rank.group?.[d[rank.field]] || d[rank.field];
        const groups = [];
        all.forEach((d) => { const last = groups[groups.length - 1]; if (last && groupOf(last[0]) === groupOf(d)) last.push(d); else groups.push([d]); });
        const pages = [];
        let cur = [];
        groups.forEach((g) => {
          if (cur.length && cur.length + g.length > limit) { pages.push(cur); cur = []; }
          if (g.length > limit) {
            for (let i = 0; i < g.length; i += limit) { const part = g.slice(i, i + limit); if (part.length === limit) pages.push(part); else cur = part; }
          } else cur.push(...g);
        });
        if (cur.length) pages.push(cur);
        return res.json({ items: pages[page - 1] || [], page, limit, total: all.length, pages: pages.length || 1 });
      }
      res.json(await paginate(Model, buildFilter(req.query), req.query, { sort: sortParam(req.query, sortable, defaultSort), populate }));
    }),

    get: asyncHandler(async (req, res) => {
      const doc = await Model.findById(req.params.id);
      if (!doc) throw new AppError('Not found', 404);
      res.json(doc);
    }),

    create: asyncHandler(async (req, res) => {
      assertSafeUrls(req.body);
      const doc = await Model.create(pick(req.body, fields));
      if (onChange) await onChange({ req, action: 'created', before: null, after: doc });
      res.status(201).json(doc);
    }),

    update: asyncHandler(async (req, res) => {
      assertSafeUrls(req.body);
      const doc = await Model.findById(req.params.id);
      if (!doc) throw new AppError('Not found', 404);
      const before = idsOf(doc);
      const old = doc.toObject();
      doc.set(pick(req.body, fields));
      await doc.save();
      if (onChange) await onChange({ req, action: 'updated', before: old, after: doc });
      const after = idsOf(doc);
      await releaseImages(before.filter((id) => id && !after.includes(id))); // clean replaced images
      res.json(doc);
    }),

    remove: asyncHandler(async (req, res) => {
      const doc = await Model.findByIdAndDelete(req.params.id);
      if (!doc) throw new AppError('Not found', 404);
      await releaseImages(idsOf(doc));
      if (onChange) await onChange({ req, action: 'deleted', before: doc.toObject(), after: null });
      res.json({ deleted: true });
    }),

    /** PATCH /reorder  { ids: [id1, id2, ...] } → sets `order` by position */
    reorder: asyncHandler(async (req, res) => {
      const ids = req.body?.ids;
      if (!Array.isArray(ids) || !ids.every((i) => typeof i === 'string')) throw new AppError('ids must be an array of strings', 400);
      await Model.bulkWrite(ids.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { $set: { order: i } } } })));
      res.json({ reordered: ids.length });
    }),
  };
}
