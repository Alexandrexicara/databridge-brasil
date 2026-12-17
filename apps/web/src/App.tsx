import { useEffect, useState } from "react";
import { Activity, ArrowLeftRight, ArrowUpRight, CheckCircle2, Clock3, Database, Globe2, LockKeyhole, Network, ShieldCheck, Waypoints } from "lucide-react";

type ApiStatus = "checking" | "online" | "offline";
const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

export default function App() {
  const [apiStatus, setApiStatus] = useState<ApiStatus>("checking");

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/health`)
      .then((response) => {
        if (!response.ok) throw new Error("API indisponível");
        return response.json();
      })
      .then(() => active && setApiStatus("online"))
      .catch(() => active && setApiStatus("offline"));
    return () => { active = false; };
  }, []);

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="DataBridge Brasil início">
          <span className="brand-mark"><Waypoints size={23} /></span>
          <span>DataBridge <b>Brasil</b></span>
        </a>
        <div className="top-actions">
          <span className="secure-label"><LockKeyhole size={14}/> Conexões autorizadas</span>
          <span className={`api-pill ${apiStatus}`}><i /> API {apiStatus === "checking" ? "verificando" : apiStatus === "online" ? "online" : "não conectada"}</span>
        </div>
      </header>

      <section className="hero">
        <div className="eyebrow"><span /> INFRAESTRUTURA DE PORTABILIDADE DE DADOS</div>
        <h1>Seus dados.<br/><em>Sua escolha.</em></h1>
        <p className="hero-copy">Conectamos sistemas para que pessoas e empresas possam movimentar seus dados com autorização, transparência e segurança.</p>
        <div className="hero-actions">
          <a className="primary-button" href="#como-funciona">Conheça a plataforma <ArrowUpRight size={17}/></a>
          <span className="hero-note"><ShieldCheck size={16}/> Privacidade desde a concepção</span>
        </div>
        <div className="orb orb-one"/><div className="orb orb-two"/>
      </section>

      <section className="status-panel" aria-label="Estado do projeto">
        <div className="status-heading">
          <div><span className="section-kicker">VISÃO GERAL</span><h2>Uma ponte entre sistemas</h2></div>
          <span className="dev-tag"><Activity size={14}/> Fundação em desenvolvimento</span>
        </div>
        <div className="flow">
          <div className="flow-node"><Database/><b>Sistema de origem</b><small>Dados autorizados</small></div>
          <div className="flow-line"><span/><ArrowLeftRight size={20}/><span/></div>
          <div className="bridge-node"><Network/><b>DataBridge</b><small>Conecta · converte · valida</small></div>
          <div className="flow-line"><span/><ArrowLeftRight size={20}/><span/></div>
          <div className="flow-node"><Globe2/><b>Sistema de destino</b><small>Recebimento autorizado</small></div>
        </div>
        <p className="flow-caption">O fluxo principal será online, por APIs e conectores oficiais. Arquivos serão uma alternativa quando a integração direta não estiver disponível.</p>
      </section>

      <section id="como-funciona" className="features">
        <div className="section-heading"><span className="section-kicker">UMA INFRAESTRUTURA, TRÊS EXPERIÊNCIAS</span><h2>Portabilidade para todos os lados.</h2></div>
        <div className="feature-grid">
          <article className="feature-card"><div className="feature-icon"><Globe2/></div><h3>DataBridge Pessoas</h3><p>Solicite, autorize e acompanhe a portabilidade dos seus dados entre serviços compatíveis.</p><span>Experiência do titular</span></article>
          <article className="feature-card"><div className="feature-icon"><Database/></div><h3>DataBridge Empresas</h3><p>Planeje migrações de dados empresariais com mapeamento, validação e trilha de auditoria.</p><span>Painel empresarial</span></article>
          <article className="feature-card"><div className="feature-icon"><Network/></div><h3>DataBridge Connect</h3><p>Integre aplicações por APIs documentadas, com autenticação e permissões controladas.</p><span>Infraestrutura para devs</span></article>
        </div>
      </section>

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
