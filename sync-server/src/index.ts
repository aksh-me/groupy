import { createServer } from "./server";

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

const server = createServer({
  port: Number(process.env.PORT ?? 1234),
  supabaseUrl: env("SUPABASE_URL"),
  serviceRoleKey: env("SUPABASE_SERVICE_ROLE_KEY"),
});
await server.listen();
console.log(`Groupy sync server listening on port ${server.address.port}`);
