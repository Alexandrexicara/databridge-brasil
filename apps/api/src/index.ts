import "dotenv/config";
import express, { NextFunction, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import cors from "cors";
import helmet from "helmet";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pg from "pg";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";

const { Pool } = pg;
const app = express();
const port = Number(process.env.PORT ?? 4000);
const allowedOrigins = (process.env.WEB_ORIGIN ?? "http://localhost:5173").split(",").map(v => v.trim());
const jwtSecret = process.env.JWT_SECRET ?? (process.env.NODE_ENV === "production" ? "" : "local-development-only-change-this-secret");
const pool = process.env.DATABASE_URL ? new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL.includes("neon.tech") ? { rejectUnauthorized: false } : undefined,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
}) : null;

type AuthUser = { id: string; email: string; full_name: string; is_platform_admin: boolean };
declare global { namespace Express { interface Request { authUser?: AuthUser; organizationId?: string } } }

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: (origin, callback) => {
  if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes("*")) return callback(null, true);
  return callback(new Error("Origin not allowed by CORS"));
}, credentials: true }));
app.use(express.json({ limit: "512kb" }));
app.use("/api/v1/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false }));
app.use("/api/v1", rateLimit({ windowMs: 60 * 1000, limit: 120, standardHeaders: "draft-7", legacyHeaders: false }));

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const slugify = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50);
const db = () => {
  if (!pool) throw new Error("DATABASE_NOT_CONFIGURED");
  return pool;
};
const asyncRoute = (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => Promise.resolve(fn(req, res, next)).catch(next);

async function audit(action: string, resourceType: string, resourceId: string | null, userId: string | null, organizationId: string | null, metadata: object = {}) {
  if (!pool) return;
  await pool.query(
    "INSERT INTO audit_events (organization_id,actor_user_id,action,resource_type,resource_id,metadata) VALUES ($1,$2,$3,$4,$5,$6)",
    [organizationId,userId,action,resourceType,resourceId,JSON.stringify(metadata)]
  );
}

const requireAuth = asyncRoute(async (req, res, next) => {
  if (!jwtSecret) return res.status(503).json({ error: "AUTH_NOT_CONFIGURED", message: "JWT_SECRET precisa ser configurado." });
  const header = req.header("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return res.status(401).json({ error: "UNAUTHENTICATED" });
  try {
    const payload = jwt.verify(token, jwtSecret) as jwt.JwtPayload;
    const tokenHash = hash(token);
    const session = await db().query(
      "SELECT u.id,u.email,u.full_name,u.is_platform_admin FROM user_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND u.status='active'",
      [tokenHash]
    );
    if (!session.rowCount) return res.status(401).json({ error: "SESSION_EXPIRED" });
    req.authUser = session.rows[0] as AuthUser;
    return next();
  } catch {
    return res.status(401).json({ error: "INVALID_TOKEN" });
  }
});

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: z.string().min(10).max(128),
  organizationName: z.string().trim().min(2).max(120).optional()
}).strict();

app.get("/health", asyncRoute(async (_req, res) => {
  let database = "not_configured";
  if (pool) {
    try { await pool.query("SELECT 1"); database = "connected"; }
    catch { database = "error"; }
  }
  res.status(database === "error" ? 503 : 200).json({
    status: database === "error" ? "degraded" : "ok",
    service: "databridge-api",
    version: "0.2.0",
    database,
    authenticationConfigured: Boolean(jwtSecret),
    externalConnectorsEnabled: false
  });
}));

app.get("/api/v1/connectors", asyncRoute(async (_req, res) => {
  const result = await db().query(
    "SELECT key,display_name,description,category,protocol,capabilities,status,docs_url FROM connector_definitions ORDER BY display_name"
  );
  res.json({ items: result.rows });
}));

app.post("/api/v1/auth/register", asyncRoute(async (req, res) => {
  if (!jwtSecret) return res.status(503).json({ error: "AUTH_NOT_CONFIGURED" });
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "INVALID_REQUEST", details: parsed.error.flatten() });
  const { fullName, email, password } = parsed.data;
  const organizationName = parsed.data.organizationName ?? `${fullName} — Organização`;
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query("SELECT id FROM users WHERE email=$1", [email.toLowerCase()]);
    if (existing.rowCount) { await client.query("ROLLBACK"); return res.status(409).json({ error: "EMAIL_ALREADY_REGISTERED" }); }
    const passwordHash = await bcrypt.hash(password, 12);
    const userResult = await client.query(
      "INSERT INTO users (email,password_hash,full_name,is_platform_admin) VALUES ($1,$2,$3,$4) RETURNING id,email,full_name,is_platform_admin",
      [email.toLowerCase(),passwordHash,fullName,email.toLowerCase() === (process.env.PLATFORM_ADMIN_EMAIL ?? "").toLowerCase()]
    );
    const user = userResult.rows[0];
    const orgSlug = `${slugify(organizationName)}-${randomBytes(3).toString("hex")}`;
    const orgResult = await client.query(
      "INSERT INTO organizations (name,slug) VALUES ($1,$2) RETURNING id,name,slug,plan_code",
      [organizationName,orgSlug]
    );
    const org = orgResult.rows[0];
    await client.query("INSERT INTO organization_members (organization_id,user_id,role) VALUES ($1,$2,'owner')", [org.id,user.id]);
    const token = jwt.sign({ sub: user.id }, jwtSecret, { expiresIn: "7d", jwtid: randomUUID() });
    await client.query(
      "INSERT INTO user_sessions (user_id,token_hash,expires_at) VALUES ($1,$2,now()+interval '7 days')",
      [user.id,hash(token)]
    );
    await client.query(
      "INSERT INTO audit_events (organization_id,actor_user_id,action,resource_type,resource_id,metadata) VALUES ($1,$2,'user.registered','user',$2,'{}'::jsonb)",
      [org.id,user.id]
    );
    await client.query("COMMIT");
    return res.status(201).json({ token, user, organization: org });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}));

app.post("/api/v1/auth/login", asyncRoute(async (req, res) => {
  if (!jwtSecret) return res.status(503).json({ error: "AUTH_NOT_CONFIGURED" });
  const parsed = z.object({ email: z.string().email(), password: z.string().min(1).max(128) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "INVALID_REQUEST" });
  const result = await db().query("SELECT id,email,full_name,password_hash,is_platform_admin,status FROM users WHERE email=$1", [parsed.data.email.toLowerCase()]);
  const user = result.rows[0];
  if (!user || user.status !== "active" || !(await bcrypt.compare(parsed.data.password,user.password_hash))) {
    return res.status(401).json({ error: "INVALID_CREDENTIALS" });
  }
  const token = jwt.sign({ sub: user.id }, jwtSecret, { expiresIn: "7d", jwtid: randomUUID() });
  await db().query("INSERT INTO user_sessions (user_id,token_hash,expires_at) VALUES ($1,$2,now()+interval '7 days')", [user.id,hash(token)]);
  await audit("user.login","user",user.id,user.id,null);
  delete user.password_hash;
  return res.json({ token, user });
}));

app.post("/api/v1/auth/logout", requireAuth, asyncRoute(async (req, res) => {
  const token = (req.header("authorization") ?? "").slice(7);
  await db().query("UPDATE user_sessions SET revoked_at=now() WHERE token_hash=$1 AND revoked_at IS NULL", [hash(token)]);
  await audit("user.logout","user",req.authUser!.id,req.authUser!.id,null);
  res.json({ success: true });
}));

app.get("/api/v1/me", requireAuth, asyncRoute(async (req, res) => {
  const result = await db().query(
    "SELECT o.id,o.name,o.slug,o.plan_code,m.role FROM organization_members m JOIN organizations o ON o.id=m.organization_id WHERE m.user_id=$1 AND o.status='active' ORDER BY o.created_at",
    [req.authUser!.id]
  );
  res.json({ user: req.authUser, organizations: result.rows });
}));

app.get("/api/v1/privacy/requests", requireAuth, asyncRoute(async (req, res) => {
  const result = await db().query(
    "SELECT id,request_type,status,details,created_at,completed_at FROM personal_data_requests WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100",
    [req.authUser!.id]
  );
  res.json({ items: result.rows });
}));

app.post("/api/v1/privacy/requests", requireAuth, asyncRoute(async (req, res) => {
  const parsed = z.object({
    type: z.enum(["access","portability","correction","deletion","revocation"]),
    details: z.record(z.unknown()).default({})
  }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "INVALID_REQUEST", details: parsed.error.flatten() });
  const result = await db().query(
    "INSERT INTO personal_data_requests (user_id,request_type,details) VALUES ($1,$2,$3) RETURNING id,request_type,status,created_at",
    [req.authUser!.id,parsed.data.type,JSON.stringify(parsed.data.details)]
  );
  await audit("privacy.request.created","privacy_request",result.rows[0].id,req.authUser!.id,null);
  res.status(201).json({ request: result.rows[0] });
}));

app.get("/api/v1/organizations/:organizationId/authorizations", requireAuth, asyncRoute(async (req, res) => {
  const member = await db().query("SELECT 1 FROM organization_members WHERE organization_id=$1 AND user_id=$2", [req.params.organizationId,req.authUser!.id]);
  if (!member.rowCount && !req.authUser!.is_platform_admin) return res.status(403).json({ error: "FORBIDDEN" });
  const result = await db().query(
    "SELECT id,purpose,source_connector_key,destination_connector_key,categories,legal_basis,status,granted_at,expires_at,revoked_at,created_at FROM authorization_records WHERE organization_id=$1 ORDER BY created_at DESC LIMIT 100",
    [req.params.organizationId]
  );
  res.json({ items: result.rows });
}));

app.post("/api/v1/organizations/:organizationId/authorizations/:authorizationId/revoke", requireAuth, asyncRoute(async (req, res) => {
  const result = await db().query(
    "UPDATE authorization_records SET status='revoked',revoked_at=now() WHERE id=$1 AND organization_id=$2 AND user_id=$3 AND status='granted' RETURNING id,status,revoked_at",
    [req.params.authorizationId,req.params.organizationId,req.authUser!.id]
  );
  if (!result.rowCount) return res.status(404).json({ error: "AUTHORIZATION_NOT_FOUND_OR_NOT_OWNED" });
  await audit("authorization.revoked","authorization",req.params.authorizationId,req.authUser!.id,req.params.organizationId);
  res.json({ authorization: result.rows[0] });
}));

app.get("/api/v1/organizations/:organizationId/transfers", requireAuth, asyncRoute(async (req, res) => {
  const member = await db().query("SELECT 1 FROM organization_members WHERE organization_id=$1 AND user_id=$2", [req.params.organizationId,req.authUser!.id]);
  if (!member.rowCount && !req.authUser!.is_platform_admin) return res.status(403).json({ error: "FORBIDDEN" });
  const result = await db().query(
    "SELECT id,source_connector_key,destination_connector_key,transfer_mode,status,records_total,records_transferred,bytes_transferred,error_code,created_at,completed_at FROM transfer_jobs WHERE organization_id=$1 ORDER BY created_at DESC LIMIT 100",
    [req.params.organizationId]
  );
  res.json({ items: result.rows });
}));

app.post("/api/v1/organizations/:organizationId/authorizations", requireAuth, asyncRoute(async (req, res) => {
  const parsed = z.object({
    purpose: z.string().trim().min(5).max(500),
    sourceConnector: z.string().min(2).max(80),
    destinationConnector: z.string().min(2).max(80),
    categories: z.array(z.string().min(1).max(80)).min(1).max(30),
    expiresAt: z.string().datetime().optional()
  }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "INVALID_REQUEST", details: parsed.error.flatten() });
  const member = await db().query("SELECT 1 FROM organization_members WHERE organization_id=$1 AND user_id=$2", [req.params.organizationId,req.authUser!.id]);
  if (!member.rowCount && !req.authUser!.is_platform_admin) return res.status(403).json({ error: "FORBIDDEN" });
  const a = parsed.data;
  const result = await db().query(
    "INSERT INTO authorization_records (user_id,organization_id,purpose,source_connector_key,destination_connector_key,categories,legal_basis,status,granted_at,expires_at,evidence) VALUES ($1,$2,$3,$4,$5,$6,'consent','granted',now(),$7,$8) RETURNING id,status,created_at,expires_at",
    [req.authUser!.id,req.params.organizationId,a.purpose,a.sourceConnector,a.destinationConnector,JSON.stringify(a.categories),a.expiresAt ?? null,JSON.stringify({method:"authenticated_dashboard",version:1})]
  );
  await audit("authorization.granted","authorization",result.rows[0].id,req.authUser!.id,req.params.organizationId);
  res.status(201).json({ authorization: result.rows[0] });
}));

app.post("/api/v1/organizations/:organizationId/transfers", requireAuth, asyncRoute(async (req, res) => {
  const parsed = z.object({
    authorizationId: z.string().uuid(),
    sourceConnector: z.string().min(2).max(80),
    destinationConnector: z.string().min(2).max(80),
    mode: z.enum(["api","webhook","file"]).default("api")
  }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "INVALID_REQUEST", details: parsed.error.flatten() });
  const member = await db().query("SELECT 1 FROM organization_members WHERE organization_id=$1 AND user_id=$2", [req.params.organizationId,req.authUser!.id]);
  if (!member.rowCount && !req.authUser!.is_platform_admin) return res.status(403).json({ error: "FORBIDDEN" });
  const a = parsed.data;
  const authorization = await db().query(
    "SELECT id FROM authorization_records WHERE id=$1 AND user_id=$2 AND organization_id=$3 AND source_connector_key=$4 AND destination_connector_key=$5 AND status='granted' AND (expires_at IS NULL OR expires_at>now())",
    [a.authorizationId,req.authUser!.id,req.params.organizationId,a.sourceConnector,a.destinationConnector]
  );
  if (!authorization.rowCount) return res.status(403).json({ error: "VALID_AUTHORIZATION_REQUIRED" });
  const connectorResult = await db().query(
    "SELECT key,status FROM connector_definitions WHERE key=ANY($1::text[])",
    [[a.sourceConnector,a.destinationConnector]]
  );
  const active = connectorResult.rows.filter((x:any) => x.status === "active").map((x:any) => x.key);
  if (active.length !== 2) return res.status(409).json({
    error: "CONNECTOR_NOT_READY",
    message: "A autorização foi validada, mas os conectores de origem e destino ainda não estão habilitados para transferência automática. Nenhum dado foi movido.",
    connectorStatuses: connectorResult.rows
  });
  return res.status(501).json({
    error: "TRANSFER_WORKER_NOT_DEPLOYED",
    message: "O registro e a autorização estão implementados. O executor de transferência e o conector de destino ainda precisam ser configurados; nenhum dado foi movido."
  });
}));

app.post("/api/v1/organizations/:organizationId/api-keys", requireAuth, asyncRoute(async (req, res) => {
  const parsed = z.object({ name: z.string().trim().min(2).max(80), scopes: z.array(z.enum(["transfers:read","transfers:write","connectors:read","webhooks:write"])).min(1).max(4) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "INVALID_REQUEST" });
  const member = await db().query("SELECT role FROM organization_members WHERE organization_id=$1 AND user_id=$2", [req.params.organizationId,req.authUser!.id]);
  if (!member.rowCount || !["owner","admin"].includes(member.rows[0].role)) return res.status(403).json({ error: "ADMIN_ROLE_REQUIRED" });
  const secret = `db_live_${randomBytes(32).toString("hex")}`;
  const result = await db().query(
    "INSERT INTO api_keys (organization_id,name,key_prefix,key_hash,scopes) VALUES ($1,$2,$3,$4,$5) RETURNING id,name,key_prefix,scopes,created_at",
    [req.params.organizationId,parsed.data.name,secret.slice(0,15),hash(secret),parsed.data.scopes]
  );
  await audit("api_key.created","api_key",result.rows[0].id,req.authUser!.id,req.params.organizationId);
  res.status(201).json({ apiKey: secret, metadata: result.rows[0], warning: "Guarde esta chave agora. Ela não será exibida novamente." });
}));

app.get("/api/v1/admin/overview", requireAuth, asyncRoute(async (req, res) => {
  if (!req.authUser!.is_platform_admin) return res.status(403).json({ error: "PLATFORM_ADMIN_REQUIRED" });
  const [users,orgs,transfers,connectors] = await Promise.all([
    db().query("SELECT count(*)::int AS total FROM users"),
    db().query("SELECT count(*)::int AS total FROM organizations"),
    db().query("SELECT count(*)::int AS total FROM transfer_jobs"),
    db().query("SELECT status,count(*)::int AS total FROM connector_definitions GROUP BY status")
  ]);
  res.json({ users: users.rows[0].total, organizations: orgs.rows[0].total, transfers: transfers.rows[0].total, connectors: connectors.rows });
}));

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error("API error:", err instanceof Error ? err.message : "unknown");
  if (err instanceof Error && err.message === "DATABASE_NOT_CONFIGURED") return res.status(503).json({ error: "DATABASE_NOT_CONFIGURED" });
  return res.status(500).json({ error: "INTERNAL_ERROR", message: "Ocorreu um erro interno. Consulte os logs com o identificador da solicitação." });
});

app.listen(port, () => console.log(`DataBridge API listening on port ${port}`));
