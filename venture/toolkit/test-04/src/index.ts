import { env } from "cloudflare:workers";
import { neon } from "@neondatabase/serverless";

export default {
	async fetch(): Promise<Response> {
		const sql = neon(env.DATABASE_URL);
		const rows = await sql`SELECT COUNT(*)::int AS count FROM notes`;
		return Response.json({ rows: rows[0]?.count ?? 0 });
	},
} satisfies ExportedHandler;
