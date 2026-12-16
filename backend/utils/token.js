import jwt from 'jsonwebtoken';

const hours = () => Number(process.env.TOKEN_TTL_HOURS) || 8;
const cookieBase = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.COOKIE_SAMESITE || 'lax',
});

export const signToken = (admin) =>
  jwt.sign({ id: admin._id.toString(), tv: admin.tokenVersion }, process.env.JWT_SECRET, { expiresIn: `${hours()}h` });

export const setAuthCookie = (res, token) => res.cookie('token', token, { ...cookieBase(), maxAge: hours() * 3600 * 1000 });
export const clearAuthCookie = (res) => res.clearCookie('token', cookieBase());
