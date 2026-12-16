/** Only accept plain strings from query params (blocks ?field[$ne]=x NoSQL injection). */
export const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function searchFilter(q, fields) {
  const term = str(q);
  if (!term || !fields.length) return null;
  const re = new RegExp(escapeRegex(term), 'i');
  return { $or: fields.map((f) => ({ [f]: re })) };
}

export function pageParams(query, { defLimit = 20, maxLimit = 100 } = {}) {
  const page = Math.max(1, parseInt(str(query.page), 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(str(query.limit), 10) || defLimit));
  return { page, limit, skip: (page - 1) * limit };
}

export function sortParam(query, allowed, fallback) {
  const s = str(query.sort);
  if (!s) return fallback;
  const key = s.replace(/^-/, '');
  return allowed.includes(key) ? { [key]: s.startsWith('-') ? -1 : 1 } : fallback;
}

export async function paginate(Model, filter, query, { sort, populate, select, defLimit } = {}) {
  const { page, limit, skip } = pageParams(query, { defLimit });
  let q = Model.find(filter).sort(sort || { createdAt: -1 }).skip(skip).limit(limit);
  if (select) q = q.select(select);
  if (populate) q = q.populate(populate);
  const [items, total] = await Promise.all([q.lean(), Model.countDocuments(filter)]);
  return { items, page, limit, total, pages: Math.ceil(total / limit) || 1 };
}

export const and = (...parts) => {
  const p = parts.filter(Boolean);
  return p.length ? { $and: p } : {};
};

export const pick = (obj = {}, keys = []) =>
  keys.reduce((acc, k) => (Object.prototype.hasOwnProperty.call(obj, k) ? { ...acc, [k]: obj[k] } : acc), {});
