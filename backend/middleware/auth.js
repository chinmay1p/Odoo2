import { verifyAccessToken } from '../utils/jwt.js';
import { getPrisma } from '../utils/db.js';

export async function requireAuth(req, res, next) {
	try {
		const token = req.cookies?.oneflow_access;
		if (!token) return res.status(401).json({ error: 'Unauthorized' });
		const decoded = verifyAccessToken(token);
		const prisma = await getPrisma();
		const user = await prisma.user.findUnique({ where: { id: decoded.sub } });
		if (!user) return res.status(401).json({ error: 'Unauthorized' });
		req.user = { id: user.id, role: user.role, email: user.email, name: user.name };
		next();
	} catch (e) {
		return res.status(401).json({ error: 'Unauthorized' });
	}
}

export function requireRole(...roles) {
	return (req, res, next) => {
		if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
		if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Forbidden' });
		next();
	};
}
