// Photos we have for some members, matched by the start of their name (so "Malik Zaeem Ur Rehman" finds Malik's).
// Used on both the team cards and the member profile pages, so a member shows the same photo in both places.
const PHOTOS = {
  farhansaeed: '/eb/farhan.jpg', atifijaz: '/eb/atif.jpg', sherali: '/eb/sher.jpg',
  imaantariq: '/eb/imaan.jpg', husnainrizwan: '/eb/husnain.jpg', malikzaeem: '/eb/malik.jpg',
};

export const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');

export function localPhoto(name) {
  const n = norm(name);
  return PHOTOS[Object.keys(PHOTOS).find((k) => n.startsWith(k))] || null;
}
