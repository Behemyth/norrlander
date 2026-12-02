export const DEFAULT_PAGE_SIZE = 30;

export function parsePage(value: unknown): number {
	const candidate = Array.isArray(value) ? value[0] : value;
	if (typeof candidate !== 'string' || !/^[1-9]\d*$/.test(candidate)) return 1;
	const page = Number(candidate);
	return Number.isSafeInteger(page) ? page : 1;
}

export function getPageState(total: number, requestedPage: number, pageSize = DEFAULT_PAGE_SIZE) {
	const totalPages = Math.max(1, Math.ceil(total / pageSize));
	const page = Math.min(Math.max(1, requestedPage), totalPages);
	return { page, totalPages, offset: (page - 1) * pageSize };
}
