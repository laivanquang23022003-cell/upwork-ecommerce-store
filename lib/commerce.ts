import { Commerce } from "commerce-kit";

// Override the API host (defaults to yns.store / yns.cx by key prefix). Useful for
// pointing at a dev deployment, e.g. YNS_API_URL=https://dev.axelgrubba.com
const endpoint = process.env.YNS_API_URL || undefined;

const mockProducts = [
	{
		id: "demo-ceramic-lamp",
		name: "Ceramic Table Lamp",
		slug: "ceramic-table-lamp",
		images: ["https://images.unsplash.com/photo-1507473885765-e6ed057f782c?q=80&w=1200&auto=format&fit=crop"],
		variants: [{ id: "demo-ceramic-lamp-default", price: "12900", stock: 12, images: [] }],
	},
	{
		id: "demo-linen-chair",
		name: "Linen Lounge Chair",
		slug: "linen-lounge-chair",
		images: ["https://images.unsplash.com/photo-1567016432779-094069958ea5?q=80&w=1200&auto=format&fit=crop"],
		variants: [{ id: "demo-linen-chair-default", price: "34900", stock: 8, images: [] }],
	},
	{
		id: "demo-stone-vase",
		name: "Stoneware Vase Set",
		slug: "stoneware-vase-set",
		images: ["https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?q=80&w=1200&auto=format&fit=crop"],
		variants: [{ id: "demo-stone-vase-default", price: "8900", stock: 16, images: [] }],
	},
	{
		id: "demo-oak-shelf",
		name: "Oak Display Shelf",
		slug: "oak-display-shelf",
		images: ["https://images.unsplash.com/photo-1594026112284-02bb6f3352fe?q=80&w=1200&auto=format&fit=crop"],
		variants: [{ id: "demo-oak-shelf-default", price: "21900", stock: 6, images: [] }],
	},
	{
		id: "demo-wool-throw",
		name: "Textured Wool Throw",
		slug: "textured-wool-throw",
		images: ["https://images.unsplash.com/photo-1616046229478-9901c5536a45?q=80&w=1200&auto=format&fit=crop"],
		variants: [{ id: "demo-wool-throw-default", price: "6900", stock: 21, images: [] }],
	},
	{
		id: "demo-marble-tray",
		name: "Marble Serving Tray",
		slug: "marble-serving-tray",
		images: ["https://images.unsplash.com/photo-1602872030490-4a484a7b3ba6?q=80&w=1200&auto=format&fit=crop"],
		variants: [{ id: "demo-marble-tray-default", price: "9900", stock: 10, images: [] }],
	},
];

const mockCollections = [
	{ id: "demo-home", name: "Home Decor", slug: "home-decor" },
	{ id: "demo-lighting", name: "Lighting", slug: "lighting" },
	{ id: "demo-furniture", name: "Furniture", slug: "furniture" },
];

const mockStore = {
	store: {
		name: "Luma Home",
		subdomain: "luma-home",
		settings: {
			storeDescription: "A polished ecommerce storefront demo for premium home and lifestyle products.",
			logo: "/logo.svg",
			ogimage: "/screenshot.png",
			defaultLanguage: "en",
			enabledTools: {
				blog: false,
				contactForm: true,
				newsletterPopup: false,
			},
		},
	},
	publicUrl: "http://localhost:3101",
};

const mockCommerce = {
	meGet: async () => mockStore,
	collectionBrowse: async ({ limit = mockCollections.length } = {}) => ({
		data: mockCollections.slice(0, limit),
		meta: { total: mockCollections.length },
	}),
	legalPageBrowse: async () => ({ data: [] }),
	productBrowse: async ({ limit = mockProducts.length } = {}) => ({
		data: mockProducts.slice(0, limit),
		meta: { total: mockProducts.length },
	}),
	productGet: async ({ idOrSlug }: { idOrSlug: string }) =>
		mockProducts.find((product) => product.id === idOrSlug || product.slug === idOrSlug) ?? mockProducts[0],
	cartGet: async () => null,
	search: async ({ query, limit = 6 }: { query: string; limit?: number }) => ({
		data: mockProducts
			.filter((product) => product.name.toLowerCase().includes(query.toLowerCase()))
			.slice(0, limit),
	}),
	categoriesBrowse: async () => ({ data: [] }),
	productFilters: async () => ({}),
	contactMessageCreate: async () => ({ ok: true }),
	subscriberCreate: async () => ({ ok: true }),
} as unknown as ReturnType<typeof Commerce>;

export const commerce = process.env.YNS_API_KEY
	? Commerce({
			token: process.env.YNS_API_KEY,
			endpoint,
		})
	: mockCommerce;

// Plain "use cache" (not "remote") so store settings can be part of the static
// shell — remote-cached entries defer to request time and block prerendering
// for everything that depends on them (metadata, <html lang>, nav links).
export const meGetCached = async (token?: string) => {
	"use cache";

	if (!token && !process.env.YNS_API_KEY) {
		return mockStore as Awaited<ReturnType<typeof commerce.meGet>>;
	}

	const commerce = Commerce({ token, endpoint });
	return commerce.meGet();
};

export function getStoreFaviconUrl(
	settings: Awaited<ReturnType<typeof commerce.meGet>>["store"]["settings"],
) {
	const faviconUrl =
		settings?.favicon?.imageUrl ??
		(typeof settings?.logo === "string" ? settings.logo : settings?.logo?.imageUrl) ??
		null;

	return faviconUrl;
}

export function getCanonicalUrl(): string {
	if (process.env.NEXT_PUBLIC_URL) {
		return process.env.NEXT_PUBLIC_URL.replace(/\/$/, "");
	}
	if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
		return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
	}
	if (process.env.VERCEL_URL) {
		return `https://${process.env.VERCEL_URL}`;
	}
	return "http://localhost:3000";
}

export const getSubdomainPublicUrl = async () => {
	const tenant = process.env.NEXT_PUBLIC_YNS_API_TENANT;
	if (tenant) {
		const tenantUrl = new URL(tenant);
		const [subdomain, ...base] = tenantUrl.host.split(".");
		const apiHost = base.join(".");
		if (subdomain && apiHost) {
			return {
				subdomain,
				// Preserve the tenant's scheme/port so local http backends work (not just https).
				publicUrl: `${tenantUrl.protocol}//${apiHost}`,
			};
		}
	}

	// fallback to fetching from the API if env variable is not set or invalid
	const {
		store: { subdomain },
		publicUrl,
	} = await meGetCached(process.env.YNS_API_KEY);
	return { subdomain, publicUrl };
};
