export function notFound(req, res, next) {
	const err = new Error(`Not Found - ${req.originalUrl}`);
	err.status = 404;
	next(err);
}

export function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
	const status = err.status || 500;
	const message = err.message || 'Internal Server Error';
	if (status >= 500) {
		// eslint-disable-next-line no-console
		console.error('Error:', err);
	}
	res.status(status).json({ error: message, details: err.details || undefined });
}
