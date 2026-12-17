import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { z } from "zod";

const app = express();
const port = Number(process.env.PORT ?? 4000);
const allowedOrigins = (process.env.WEB_ORIGIN ?? "http://localhost:5173").split(",");

app.use(helmet());
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: "256kb" }));

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "databridge-api",
    version: "0.1.0",
    databaseConfigured: Boolean(process.env.DATABASE_URL),
    integrationsReady: false
  });
});

app.get("/api/v1/connectors", (_req, res) => {
  res.json({
    items: [],
    message: "Nenhum conector externo foi habilitado. Integrações serão cadastradas após validação técnica e autorização."
  });
});

const transferRequest = z.object({
  sourceConnector: z.string().min(2).max(80),
  destinationConnector: z.string().min(2).max(80),
  dataCategories: z.array(z.string().min(1).max(80)).min(1).max(30),
  authorizationReference: z.string().min(8).max(160)
}).strict();

app.post("/api/v1/transfers", (req, res) => {
  const parsed = transferRequest.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "invalid_request",
      details: parsed.error.flatten()
    });
  }

  return res.status(501).json({
    error: "connectors_not_configured",
    message: "A solicitação foi validada, mas nenhuma transferência será iniciada até que origem, destino, identidade, autorização e conectores estejam configurados."
  });
});

app.use((_req, res) => {
  res.status(404).json({ error: "not_found" });
});

app.listen(port, () => {
  console.log(`DataBridge API listening on port ${port}`);
});
