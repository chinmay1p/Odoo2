import jwt from 'jsonwebtoken';

const ACCESS_EXPIRY = '15m';
const REFRESH_EXPIRY = '7d';

export function signAccessToken(payload) {
	return jwt.sign(payload, process.env.JWT_ACCESS_SECRET, { expiresIn: ACCESS_EXPIRY });
}

export function signRefreshToken(payload) {
	return jwt.sign(payload, process.env.JWT_REFRESH_SECRET, { expiresIn: REFRESH_EXPIRY });
}

export function verifyAccessToken(token) {
	return jwt.verify(token, process.env.JWT_ACCESS_SECRET);
}

export function verifyRefreshToken(token) {
	return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
}

export function setAuthCookies(res, accessToken, refreshToken) {
	const secure = String(process.env.COOKIE_SECURE) === 'true';
	const sameSite = process.env.COOKIE_SAME_SITE || 'lax';
	const domain = process.env.COOKIE_DOMAIN || undefined;
	res.cookie('oneflow_access', accessToken, {
		httpOnly: true,
		secure,
		sameSite,
		domain,
		path: '/',
		maxAge: 15 * 60 * 1000,
	});
	res.cookie('oneflow_refresh', refreshToken, {
		httpOnly: true,
		secure,
		sameSite,
		domain,
		path: '/api/auth/refresh',
		maxAge: 7 * 24 * 60 * 60 * 1000,
	});
}

export function clearAuthCookies(res) {
	const secure = String(process.env.COOKIE_SECURE) === 'true';
	const sameSite = process.env.COOKIE_SAME_SITE || 'lax';
	const domain = process.env.COOKIE_DOMAIN || undefined;
	res.clearCookie('oneflow_access', { httpOnly: true, secure, sameSite, domain, path: '/' });
	res.clearCookie('oneflow_refresh', { httpOnly: true, secure, sameSite, domain, path: '/api/auth/refresh' });
}
