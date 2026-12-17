import { createClient } from "@libsql/client/web";
import { SKEMA_SLOT } from "./skema";
import { tanganiSlot } from "./slot-handler";

export interface Env {
  TURSO_URL: string;
  TURSO_AUTH_TOKEN: string;
}

let skemaSiap: Promise<void> | null = null;

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (!env.TURSO_URL || !env.TURSO_AUTH_TOKEN) {
      return new Response(JSON.stringify({ galat: "server" }), {
        status: 500,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    const db = createClient({
      url: env.TURSO_URL,
      authToken: env.TURSO_AUTH_TOKEN,
    });

    // Jalankan DDL sekali per isolate; reset jika gagal agar request berikut dapat mencoba ulang.
    if (!skemaSiap) {
      skemaSiap = db
        .execute(SKEMA_SLOT)
        .then(() => undefined)
        .catch((err: unknown) => {
          skemaSiap = null;
          throw err;
        });
    }

    try {
      await skemaSiap;
      return await tanganiSlot(request, db);
    } catch {
      return new Response(JSON.stringify({ galat: "server" }), {
        status: 500,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }
  },
};

export default worker;
