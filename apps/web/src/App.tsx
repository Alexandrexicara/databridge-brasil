import { FormEvent, useEffect, useMemo, useState } from "react";
import { Activity, ArrowLeftRight, ArrowUpRight, CheckCircle2, Clock3, Database, Globe2, KeyRound, LockKeyhole, LogOut, Network, ShieldCheck, Waypoints, XCircle } from "lucide-react";

type User = { id: string; email: string; full_name: string; is_platform_admin: boolean };
type Organization = { id: string; name: string; slug: string; plan_code: string; role: string };
type Connector = { key: string; display_name: string; description: string; protocol: string; status: string; capabilities: string[] };
type Transfer = { id: string; source_connector_key: string; destination_connector_key: string; status: string; created_at: string };
type Session = { token: string; user: User; organizations: Organization[] };
const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

async function api(path: string, token?: string, options: RequestInit = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message ?? data.error ?? `HTTP ${response.status}`);
  return data;
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem("databridge_token") ?? "");
  const [user, setUser] = useState<User | null>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [connectors, setConnectors] = useState<Connector[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [apiStatus, setApiStatus] = useState<"checking"|"online"|"offline">("checking");
  const [authMode, setAuthMode] = useState<"login"|"register">("register");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [organizationName, setOrganizationName] = useState("");

  const organization = organizations[0];
  const readyConnectors = useMemo(() => connectors.filter(c => c.status === "active"), [connectors]);

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/health`).then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(() => active && setApiStatus("online"))
      .catch(() => active && setApiStatus("offline"));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    Promise.all([api("/api/v1/me", token), api("/api/v1/connectors")])
      .then(([me, connectorData]) => {
        if (!active) return;
        setUser(me.user);
        setOrganizations(me.organizations);
        setConnectors(connectorData.items ?? []);
        const org = me.organizations?.[0];
        if (org) return api(`/api/v1/organizations/${org.id}/transfers`, token).then(data => active && setTransfers(data.items ?? []));
      })
      .catch((e: Error) => {
        if (!active) return;
        if (e.message === "UNAUTHENTICATED" || e.message === "SESSION_EXPIRED" || e.message === "INVALID_TOKEN") logout();
        else setError(e.message);
      });
    return () => { active = false; };
  }, [token]);

  function logout() {
    if (token) api("/api/v1/auth/logout", token, { method: "POST" }).catch(() => undefined);
    localStorage.removeItem("databridge_token");
    setToken(""); setUser(null); setOrganizations([]); setTransfers([]);
  }

  async function submitAuth(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const path = authMode === "register" ? "/api/v1/auth/register" : "/api/v1/auth/login";
      const body = authMode === "register"
        ? { fullName, email, password, ...(organizationName ? { organizationName } : {}) }
        : { email, password };
      const data = await api(path, undefined, { method: "POST", body: JSON.stringify(body) });
      localStorage.setItem("databridge_token", data.token);
      setToken(data.token);
      setUser(data.user);
      if (data.organization) setOrganizations([data.organization]);
      setNotice("Acesso realizado com sucesso.");
      setPassword("");
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível entrar."); }
    finally { setBusy(false); }
  }

  const title = user ? "Seu espaço de dados" : "Seus dados. Sua escolha.";
  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="DataBridge Brasil início"><span className="brand-mark"><Waypoints size={23}/></span><span>DataBridge <b>Brasil</b></span></a>
        <div className="top-actions">
          <span className="secure-label"><LockKeyhole size={14}/> Conexões autorizadas</span>
          <span className={`api-pill ${apiStatus}`}><i/> API {apiStatus === "checking" ? "verificando" : apiStatus === "online" ? "online" : "indisponível"}</span>
          {user && <button className="logout-button" onClick={logout}><LogOut size={15}/> Sair</button>}
        </div>
      </header>

      {!user ? (
        <>
          <section className="hero">
            <div className="eyebrow"><span/> INFRAESTRUTURA DE PORTABILIDADE DE DADOS</div>
            <h1>Seus dados.<br/><em>Sua escolha.</em></h1>
            <p className="hero-copy">Conectamos pessoas, empresas e sistemas para movimentar dados com autorização, transparência e segurança. O fluxo prioritário é online, por APIs e integrações oficiais.</p>
            <div className="hero-actions"><a className="primary-button" href="#acesso">Começar agora <ArrowUpRight size={17}/></a><span className="hero-note"><ShieldCheck size={16}/> Privacidade desde a concepção</span></div>
            <div className="orb orb-one"/><div className="orb orb-two"/>
          </section>

          <section id="acesso" className="auth-layout">
            <div className="auth-intro">
              <span className="section-kicker">ACESSO À PLATAFORMA</span>
              <h2>Uma ponte segura entre seus sistemas.</h2>
              <p>Crie seu espaço para acompanhar solicitações, autorizações e operações de portabilidade.</p>
              <div className="auth-benefit"><ShieldCheck/><span><b>Autorização rastreável</b><small>Você acompanha o que foi autorizado e para qual finalidade.</small></span></div>
              <div className="auth-benefit"><Activity/><span><b>Operações transparentes</b><small>Histórico e status ficam disponíveis no painel.</small></span></div>
            </div>
            <form className="auth-card" onSubmit={submitAuth}>
              <div className="auth-tabs">
                <button type="button" className={authMode === "register" ? "selected" : ""} onClick={() => setAuthMode("register")}>Criar conta</button>
                <button type="button" className={authMode === "login" ? "selected" : ""} onClick={() => setAuthMode("login")}>Entrar</button>
              </div>
              <h2>{authMode === "register" ? "Crie seu acesso" : "Bem-vindo de volta"}</h2>
              {authMode === "register" && <label>Nome completo<input value={fullName} onChange={e=>setFullName(e.target.value)} required minLength={2} autoComplete="name" placeholder="Seu nome"/></label>}
              <label>E-mail<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email" placeholder="voce@empresa.com.br"/></label>
              <label>Senha<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={authMode === "register" ? 10 : 1} autoComplete={authMode === "register" ? "new-password" : "current-password"} placeholder={authMode === "register" ? "Mínimo de 10 caracteres" : "Sua senha"}/></label>
              {authMode === "register" && <label>Nome da empresa ou espaço <small>(opcional)</small><input value={organizationName} onChange={e=>setOrganizationName(e.target.value)} placeholder="Minha empresa"/></label>}
              {error && <div className="alert error"><XCircle size={16}/>{error}</div>}
              {notice && <div className="alert success"><CheckCircle2 size={16}/>{notice}</div>}
              <button className="primary-button full" disabled={busy || apiStatus !== "online"}>{busy ? "Aguarde..." : authMode === "register" ? "Criar conta segura" : "Entrar na plataforma"} <ArrowUpRight size={16}/></button>
              {apiStatus !== "online" && <p className="form-hint">A API ainda não está disponível. O cadastro será liberado quando o backend estiver implantado.</p>}
              <p className="form-hint">Ao continuar, você concorda em utilizar a plataforma conforme seus termos e aviso de privacidade.</p>
            </form>
          </section>
        </>
      ) : (
        <section className="dashboard">
          <div className="dashboard-heading"><div><span className="section-kicker">PAINEL DATABRIDGE</span><h1 className="dashboard-title">Olá, {user.full_name.split(" ")[0]}.</h1><p>Gerencie seus espaços, conectores e solicitações de portabilidade.</p></div><div className="user-chip"><span>{user.full_name.slice(0,1).toUpperCase()}</span><div><b>{user.full_name}</b><small>{user.email}</small></div></div></div>
          <div className="metric-grid"><article><Database/><span>Organizações</span><b>{organizations.length}</b></article><article><Network/><span>Conectores ativos</span><b>{readyConnectors.length}</b></article><article><ArrowLeftRight/><span>Transferências</span><b>{transfers.length}</b></article><article><ShieldCheck/><span>Perfil</span><b>{user.is_platform_admin ? "Admin" : "Membro"}</b></article></div>
          <div className="dashboard-grid">
            <section className="dashboard-card"><div className="card-heading"><div><span className="section-kicker">SEUS ESPAÇOS</span><h2>Organizações</h2></div></div>{organizations.map(org=><div className="org-row" key={org.id}><div className="org-icon"><Database/></div><div><b>{org.name}</b><small>{org.role} · Plano {org.plan_code}</small></div><span className="status-label">Ativa</span></div>)}</section>
            <section className="dashboard-card"><div className="card-heading"><div><span className="section-kicker">INTEGRAÇÕES</span><h2>Catálogo de conectores</h2></div></div>{connectors.map(c=><div className="connector-row" key={c.key}><div><b>{c.display_name}</b><small>{c.description}</small></div><span className={c.status === "active" ? "status-label" : "status-label planned"}>{c.status === "active" ? "Disponível" : "Em preparação"}</span></div>)}</section>
            <section className="dashboard-card wide"><div className="card-heading"><div><span className="section-kicker">ATIVIDADE</span><h2>Transferências recentes</h2></div><span className="dev-tag"><Clock3 size={14}/> Histórico</span></div>{transfers.length ? transfers.map(t=><div className="transfer-row" key={t.id}><ArrowLeftRight/><div><b>{t.source_connector_key} → {t.destination_connector_key}</b><small>{new Date(t.created_at).toLocaleString("pt-BR")}</small></div><span className="status-label planned">{t.status}</span></div>) : <div className="empty-state"><ArrowLeftRight/><b>Nenhuma transferência registrada</b><p>Quando uma integração compatível estiver configurada e autorizada, as operações aparecerão aqui.</p></div>}</section>
          </div>
          {user.is_platform_admin && <div className="admin-note"><KeyRound/> Perfil de administrador da plataforma identificado. O console administrativo será habilitado nesta conta.</div>}
        </section>
      )}

      <section className="principles">
        <div><ShieldCheck/><b>Autorização explícita</b><small>Acesso limitado à finalidade aprovada.</small></div>
        <div><LockKeyhole/><b>Segurança por padrão</b><small>Proteção e controle em cada etapa.</small></div>
        <div><Clock3/><b>Rastreabilidade</b><small>Histórico das operações e resultados.</small></div>
        <div><CheckCircle2/><b>Validação de dados</b><small>Conferência antes da entrega.</small></div>
      </section>
      <footer><a className="brand" href="/"><span className="brand-mark"><Waypoints size={19}/></span><span>DataBridge <b>Brasil</b></span></a><span>Portabilidade com liberdade e responsabilidade.</span><span>© {new Date().getFullYear()} DataBridge Brasil</span></footer>
    </main>
  );
}
