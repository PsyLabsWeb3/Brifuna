import Link from "next/link";
import { ArrowUpRight, ArrowRight, Check, Sparkles, ShieldCheck } from "lucide-react";
import { Logo, Artwork } from "@/components/visuals";
export default function Home() {
  return <main className="landing">
    <nav className="landing-nav"><Logo/><div className="nav-links"><a href="#como-funciona">Cómo funciona</a><a href="#precio">Precio transparente</a></div><Link href="/studio" className="button small dark">Entrar al estudio <ArrowUpRight size={16}/></Link></nav>
    <section className="hero"><div className="hero-copy">
      <div className="eyebrow"><span className="status-dot"/> UN PEQUEÑO ESTUDIO. GRANDES IDEAS.</div>
      <h1>Tu marca tiene<br/>algo que contar<span className="accent">.</span></h1>
      <p>De una idea a tres piezas listas para compartir.<br className="desktop"/> Tú pones la intención. Brifuna, el movimiento.</p>
      <Link href="/studio" className="button accent-bg">Crear mi primer lote <ArrowUpRight size={19}/></Link>
      <div className="hero-note"><Check size={14}/> Sin suscripción <span>·</span> Apruebas antes de pagar</div>
    </div><div className="hero-art"><div className="art-label"><Sparkles size={14}/> UN BRIEF, TRES POSIBILIDADES</div><div className="hero-card one"><Artwork variant={0}/><span>01 / UNA HISTORIA</span></div><div className="hero-card two"><Artwork variant={1}/><span>02 / OTRA MIRADA</span></div><div className="hero-card three"><Artwork variant={2}/><span>03 / ALGO NUEVO</span></div><div className="sketch-note">de tu idea<br/>a tu próxima publicación <ArrowUpRight size={25}/></div><span className="example-label">Composiciones ilustrativas</span></div></section>
    <section className="trust-strip"><span>HECHO PARA MARCAS CON ALGO PROPIO</span><p>Menos pestañas abiertas. <strong>Más ideas afuera.</strong></p><div><ShieldCheck size={20}/> Tu aprobación siempre va primero.</div></section>
    <section id="como-funciona" className="how-section"><div className="section-intro"><span className="eyebrow">DEL «¿QUÉ PUBLICO?» AL «YA ESTÁ»</span><h2>Una idea.<br/>Un lote. Listo.</h2></div><div className="how-grid">
      {[["01","Dale contexto","Cuéntanos de tu marca, comparte tus referencias y dinos qué quieres comunicar."],["02","Hazlo tuyo","Revisa las tres propuestas, ajusta los textos y aprueba el coste exacto."],["03","Llévatelo todo","Brifuna genera las imágenes. Descarga tus piezas y copia sus textos."]].map(([n,t,d])=><article key={n}><span className="step-number">{n}</span><h3>{t}</h3><p>{d}</p></article>)}
    </div></section>
    <section id="precio" className="pricing-section"><div><span className="eyebrow">LAS CUENTAS, CLARAS</span><h2>Pagas lo que cuesta.<br/>Y un poquito por hacerlo fácil.</h2><p>El coste de generación de ReelMotion + una comisión del 0,5 %.<br/>Sin mensualidades. Ves el total antes de aprobar.</p></div><div className="price-equation"><span>Generación</span><strong>+ 0,5<span>%</span></strong><small>por preparar y coordinar tu lote</small><Link href="/studio">Abrir mi estudio <ArrowRight size={18}/></Link></div></section>
    <footer className="landing-footer"><Logo/><span>Más espacio para tus ideas.</span><small>Brifuna · 2026</small></footer>
  </main>;
}
