"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePrivy, useWallets, useAddFunds } from "@privy-io/react-auth";
import { ArrowUpRight, ArrowLeft, ArrowRight, Check, CheckCircle2, ChevronRight, Download, ImagePlus,
  LayoutGrid, LoaderCircle, LogOut, Plus, ShieldCheck, Sparkles, Wallet, X, Copy, Clock3, Palette } from "lucide-react";
import type { PaymentRequired } from "@x402/core/types";
import type { Address, EIP1193Provider } from "viem";
import { createWalletClient, custom, createPublicClient, http, erc20Abi } from "viem";
import { celo } from "viem/chains";
import { Logo, Artwork } from "./visuals";
import { privyAppId } from "./providers";
import { assertTerms, signPayment } from "@/lib/payment";
import { readApiJson } from "@/lib/api-response";
import { money, type Brand, type Order, type Proposal, type SellerStatus } from "@/lib/types";

const emptyBrand: Brand = { name: "", description: "", audience: "", tone: "Cercano y natural", colors: ["#F4C99E", "#826897", "#23284F"], references: [] };
const labels: Record<string,string> = { draft: "En preparación", quoted: "Por aprobar", approved: "Aprobado",
  authorized: "Listo para pagar", payment_pending: "Confirmando pago", generating: "Creando tu lote",
  completed: "Listo para descargar", partial: "Entrega parcial", failed: "Necesita atención", cancelled: "Cancelado" };
const briefIdeas = ["Presentar mi marca", "Mostrar un producto", "Compartir nuestra historia"];
type View = "overview" | "brand" | "create" | "order";
export function Studio() { return privyAppId ? <ConnectedStudio/> : <StudioPreview/>; }
function ConnectedStudio() {
  const { ready, authenticated, login, logout, user, getAccessToken } = usePrivy();
  const { wallets } = useWallets();
  const { addFunds } = useAddFunds();
  const [balance,setBalance] = useState<string|null>(null);
  const payerWallet=wallets.find(w=>w.walletClientType==="privy")??wallets[0];
  const [brand,setBrand] = useState<Brand>(emptyBrand), [previews,setPreviews] = useState<string[]>([]);
  const [orders,setOrders] = useState<Order[]>([]), [order,setOrder] = useState<Order|null>(null);
  const [view,setView] = useState<View>("overview"), [brief,setBrief] = useState("");
  const [busy,setBusy] = useState<string|null>(null), [error,setError] = useState<string|null>(null);
  const [notice,setNotice] = useState<string|null>(null);
  const [sellerStatus,setSellerStatus] = useState<SellerStatus|null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(()=>{
    if(!authenticated||!payerWallet){setBalance(null);return;}
    let live=true;
    const rpc=createPublicClient({chain:celo,transport:http(process.env.NEXT_PUBLIC_CELO_RPC_URL??"https://forno.celo.org")});
    rpc.readContract({address:"0xcebA9300f2b948710d2653dD7B07f33A8B32118C",abi:erc20Abi,
      functionName:"balanceOf",args:[payerWallet.address as Address]}).then(value=>{if(live)setBalance(value.toString());}).catch(()=>{});
    return()=>{live=false;};
  },[authenticated,payerWallet?.address,orders.length,order?.payment?.state]);
  const request = useCallback(async (path: string, init?: RequestInit) => {
    const token = await getAccessToken();
    const headers = new Headers(init?.headers);
    if (token) headers.set("Authorization","Bearer " + token);
    if (init?.body && !(init.body instanceof FormData)) headers.set("Content-Type","application/json");
    return fetch("/api/brifuna" + path, { ...init, headers, cache: "no-store" });
  },[getAccessToken]);
  const api = useCallback(async (path: string, body?: unknown) => {
    const res = await request(path, body === undefined ? {} : { method: "POST", body: JSON.stringify(body) });
    const data = await readApiJson(res);
    if (!res.ok) throw new Error(data.error?.message ?? "No se pudo completar la operación.");
    return data;
  },[request]);
  const work = async (label: string, fn: ()=>Promise<void>) => {
    setError(null); setNotice(null); setBusy(label);
    try { await fn(); } catch(e) { setError(e instanceof Error ? e.message : "Inténtalo de nuevo."); }
    finally { setBusy(null); }
  };
  useEffect(()=>{
    if (!authenticated) { setOrders([]);setOrder(null);setBrand(emptyBrand);setPreviews([]);return; }
    let live = true;
    Promise.all([api("/brand"),api("/orders")]).then(([a,b])=>{
      if (live) { if (a.brand) setBrand(a.brand); setPreviews(a.previews ?? []);setOrders(b.orders); }
    }).catch(e=>{ if (live) setError(e.message); });
    return ()=>{live=false;};
  },[authenticated,api]);
  useEffect(()=>{
    if (!order || !["payment_pending","generating"].includes(order.state)) return;
    let live=true;
    const interval=setInterval(()=>{
      api("/orders/"+order.id).then(d=>{if(live)setOrder(d.order);}).catch(()=>{});
    },5000);
    return ()=>{live=false;clearInterval(interval);};
  },[order?.id,order?.state,api]);
  useEffect(()=>{
    let live=true;
    api("/seller").then(value=>{if(live)setSellerStatus(value);}).catch(()=>{if(live)setSellerStatus(null);});
    return()=>{live=false;};
  },[api,order?.id,order?.state]);
  const refreshQuote = ()=>work("Actualizando la cotización",async()=>{
    if(!order||order.payment)return;
    if(!payerWallet)throw new Error("Tu wallet se está preparando. Inténtalo en unos segundos.");
    if(["draft","quoted"].includes(order.state))
      await api("/orders/"+order.id+"/proposals",{proposals:order.proposals});
    const response=await api("/orders/"+order.id+"/quote",{payer:payerWallet.address});
    setOrder(response.order);setNotice("Revisa la cotización actualizada antes de aprobar y pagar.");
  });
  const saveBrand = ()=>work("Guardando tu marca",async()=>{
    const d=await api("/brand",brand);setBrand(d.brand);setView("create");setNotice("Tu marca ya tiene un lugar.");
  });
  const upload = (file: File)=>work("Subiendo referencia",async()=>{
    if (brand.references.length>=4) throw new Error("Puedes guardar hasta cuatro referencias.");
    const form=new FormData();form.append("file",file);
    const res=await request("/references",{method:"POST",body:form});const d=await readApiJson(res);
    if(!res.ok)throw new Error(d.error?.message??"No se pudo subir la imagen.");
    setBrand(b=>({...b,references:[...b.references,d.path]}));setPreviews(p=>[...p,d.previewUrl]);
  });
  const create = ()=>work("Preparando tres buenas ideas",async()=>{
    if(!brand.id){setView("brand");return;}
    const d=await api("/orders",{brief});setOrder(d.order);setOrders(v=>[d.order,...v]);setView("order");
  });
  const buy = ()=>work("Preparando tu compra",async()=>{
    if(!order)return;
    let current:Order=(await api("/orders/"+order.id)).order;
    if(current.payment){setOrder(current);return;}
    if (["draft","quoted"].includes(current.state) && JSON.stringify(current.proposals)!==JSON.stringify(order.proposals)) {
      current=(await api("/orders/"+order.id+"/proposals",{proposals:order.proposals})).order;
    }
    const payer=wallets.find(w=>w.walletClientType==="privy")??wallets[0];
    if(!payer)throw new Error("Tu wallet se está preparando. Inténtalo en unos segundos.");
    await payer.switchChain(42220);
    const provider=await payer.getEthereumProvider() as EIP1193Provider;
    if(["draft","quoted"].includes(current.state) || current.quote && Date.parse(current.quote.expiresAt)<=Date.now()){
      setBusy("Confirmando el coste de tu lote");
      const quoted=await api("/orders/"+order.id+"/quote",{payer:payer.address});
      current=quoted.order;setOrder(current);
      setBusy("Confirma tu aprobación en la wallet");
      const wallet=createWalletClient({account:payer.address as Address,chain:celo,transport:custom(provider)});
      const signature=await wallet.signTypedData(quoted.approval);
      current=(await api("/orders/"+order.id+"/approve",{signature})).order;setOrder(current);
    }
    setBusy("Verificando al agente de compra");
    const prepared=await api("/orders/"+order.id+"/prepare",{});
    current=prepared.order;setOrder(current);
    const path="/orders/"+order.id+"/purchase";
    const headers={"Idempotency-Key":"brifuna-"+order.id,"X-Brifuna-Authorization":prepared.authorization};
    const challenge=await request(path,{method:"POST",headers});
    if(challenge.status!==402){
      const d=await readApiJson(challenge);
      if(!challenge.ok)throw new Error(d.error?.message??"No se pudo preparar el pago.");
      setOrder(d.order);return;
    }
    const required=await readApiJson(challenge) as PaymentRequired;
    const resource=required.resource?.url??"";
    // Host may differ from the same-origin proxy, but the backend fixes this order-specific resource.
    if(!resource.endsWith("/api/brifuna/orders/"+order.id+"/purchase"))throw new Error("El recurso de pago no coincide.");
    assertTerms(required,current.quote!,resource);
    setBusy("Confirma el pago en tu wallet");
    const signature=await signPayment(required,current.quote!,provider);
    setBusy("Enviando tu pedido");
    const response=await request(path,{method:"POST",headers:{...headers,"PAYMENT-SIGNATURE":signature}});
    const result=await readApiJson(response);
    if(!response.ok)throw new Error(result.error?.message??"Consulta el estado de tu pedido antes de volver a intentarlo.");
    setOrder(result.order);setNotice("Pedido recibido. Puedes cerrar el estudio y regresar más tarde.");
  });
  const editProposal = (index:number,key:keyof Proposal,value:string)=>{
    setOrder(o=>o?{...o,proposals:o.proposals.map((p,i)=>i===index?{...p,[key]:value}:p)}:o);
  };
  const saveProposals = ()=>work("Guardando tus ajustes",async()=>{
    if(!order)return;
    const d=await api("/orders/"+order.id+"/proposals",{proposals:order.proposals});setOrder(d.order);setNotice("Ajustes guardados.");
  });
  const signedIn=ready&&authenticated;
  return <Shell view={view} brandName={brand.name} email={user?.email?.address}
    onView={v=>{setView(v);if(v==="overview"&&authenticated)api("/orders").then(d=>setOrders(d.orders)).catch(()=>{});}}
    onLogout={signedIn?logout:undefined} headerAction={signedIn?<div className="header-actions">
      <button className="button outline small" title="Agregar saldo a tu wallet" disabled={!payerWallet||!!busy}
        onClick={()=>work("Preparando tu wallet",async()=>{
          if(!payerWallet)return;
          await addFunds({destination:{address:payerWallet.address,chain:"eip155:42220",asset:"0xcebA9300f2b948710d2653dD7B07f33A8B32118C"},fiat:{},crypto:{}});
          setNotice("El saldo puede tardar unos momentos en actualizarse.");
        })}><Wallet size={14}/>{balance?money(balance)+" USDC":"Agregar saldo"}</button>
      <button className="button dark small" onClick={()=>setView(brand.id?"create":"brand")}><Plus size={16}/> Nuevo lote</button>
    </div>:<button className="button dark small" disabled={!ready} onClick={login}>Entrar con mi correo <ArrowUpRight size={15}/></button>}>
    {!signedIn?<div className="login-panel"><span className="eyebrow">TU PRÓXIMA BUENA IDEA EMPIEZA AQUÍ</span><h1>Un espacio para<br/>hacer crecer tu marca.</h1><p>Entra con tu correo para guardar tus referencias,<br/>preparar tus piezas y volver cuando quieras.</p><button className="button accent-bg" onClick={login} disabled={!ready}>Entrar al estudio <ArrowUpRight size={18}/></button><div className="login-art"><Artwork variant={0}/><Artwork variant={1}/><Artwork variant={2}/></div></div>:
    <>{error&&<div role="alert" className="message error">{error}<button aria-label="Cerrar aviso" onClick={()=>setError(null)}><X size={16}/></button></div>}
    {notice&&<div role="status" className="message success"><CheckCircle2 size={18}/>{notice}</div>}
    {sellerStatus?.required&&sellerStatus.authorized&&sellerStatus.seller&&<div className="seller-banner">
      <ShieldCheck size={18}/><span>Vendedor autorizado en Odeleite: <strong>{sellerStatus.seller.businessName}</strong> · Self #{sellerStatus.seller.selfAgentId}</span>
      <a href={sellerStatus.seller.verificationUrl} target="_blank" rel="noreferrer">Consultar autorización <ArrowUpRight size={13}/></a>
    </div>}
    {busy&&<div role="status" className="busy-overlay"><LoaderCircle className="spin" size={22}/>{busy}<span>Un momento, estamos cuidando los detalles.</span></div>}
    {view==="overview"&&<Overview brand={brand} orders={orders} onNew={()=>setView(brand.id?"create":"brand")} onOpen={o=>{setOrder(o);setView("order");api("/orders/"+o.id).then(d=>setOrder(d.order)).catch(e=>setError(e.message));}}/>}
    {view==="brand"&&<><PageTitle eyebrow="EL PUNTO DE PARTIDA" title="Primero, tu esencia." description="Un poco de contexto para que cada pieza se sienta tuya."/>
      <div className="brand-layout"><form className="panel brand-form" onSubmit={e=>{e.preventDefault();saveBrand();}}>
        <Field label="¿Cómo se llama tu marca?" value={brand.name} onChange={v=>setBrand({...brand,name:v})} placeholder="El nombre que quieres que recuerden" maxLength={100}/>
        <Field label="¿Qué hace especial a tu negocio?" value={brand.description} onChange={v=>setBrand({...brand,description:v})} placeholder="Qué ofreces, por qué lo haces y qué te diferencia." multiline maxLength={1500}/>
        <div className="two-fields"><Field label="¿A quién le hablas?" value={brand.audience} onChange={v=>setBrand({...brand,audience:v})} placeholder="Personas que disfrutan…"/><Field label="¿Cómo suena tu marca?" value={brand.tone} onChange={v=>setBrand({...brand,tone:v})} placeholder="Cercano, elegante, atrevido…"/></div>
        <label className="field"><span>Tus colores</span><div className="color-inputs">{brand.colors.map((color,i)=><label key={i} className="color-picker"><input type="color" value={color} aria-label={"Color "+(i+1)} onChange={e=>setBrand({...brand,colors:brand.colors.map((v,j)=>j===i?e.target.value:v)})}/><span>{color.toUpperCase()}</span></label>)}</div></label>
        <button type="submit" className="button accent-bg" disabled={!!busy}>Guardar y seguir <ArrowRight size={17}/></button>
      </form><aside className="panel references-panel"><span className="mini-icon"><ImagePlus size={23}/></span><h3>Una imagen dice mucho.</h3><p>Comparte tu logo, tus productos o referencias de estilo. Hasta cuatro imágenes, de 5 MB cada una.</p>
        <input type="file" ref={fileInput} hidden accept="image/png,image/jpeg,image/webp" onChange={e=>{if(e.target.files?.[0])void upload(e.target.files[0]);e.target.value="";}}/>
        <button className="upload-zone" disabled={!!busy||brand.references.length>=4} onClick={()=>fileInput.current?.click()}><Plus size={22}/><span>Subir una referencia</span><small>JPG, PNG o WebP</small></button>
        <div className="reference-grid">{previews.map((url,i)=><div key={url}><img src={url} alt={"Referencia "+(i+1)}/><button aria-label="Quitar referencia" onClick={()=>{setPreviews(p=>p.filter((_,j)=>i!==j));setBrand(b=>({...b,references:b.references.filter((_,j)=>i!==j)}));}}><X size={13}/></button></div>)}</div>
      </aside></div></>}
    {view==="create"&&<><PageTitle eyebrow="DE LA IDEA AL PRIMER BORRADOR" title="¿Qué quieres contar?" description="Una buena pieza empieza con una intención. Cuéntanos la tuya."/>
      <div className="create-layout"><section className="panel brief-panel"><div className="brand-chip"><span style={{background:brand.colors[0]}}/>{brand.name||"Tu marca"}</div>
        <label className="field"><span>Tu brief</span><textarea rows={7} value={brief} maxLength={3000} onChange={e=>setBrief(e.target.value)} placeholder="Por ejemplo: quiero presentar nuestra nueva mezcla de café. Es de productores locales, tiene notas de chocolate y nos gustaría transmitir una pausa en medio del día."/></label>
        <div className="idea-chips">{briefIdeas.map(t=><button key={t} onClick={()=>setBrief(t+": ")}>{t} <Plus size={13}/></button>)}</div>
        <div className="brief-bottom"><span><Sparkles size={16}/> 3 imágenes + 3 textos</span><button className="button accent-bg" disabled={!!busy||brief.trim().length<10} onClick={create}>Preparar propuestas <ArrowUpRight size={17}/></button></div>
      </section><aside className="creative-note"><span className="note-spark">✳</span><h3>Lo específico<br/>se siente.</h3><p>Habla de una idea, un producto o un momento. Añade lo que sí debe aparecer y lo que prefieres evitar.</p><small>Las propuestas todavía no generan imágenes ni realizan cobros.</small></aside></div></>}
    {view==="order"&&order&&<><button className="back-button" onClick={()=>setView("overview")}><ArrowLeft size={15}/> Todos mis lotes</button>
      <PageTitle eyebrow={order.brand.name.toUpperCase()} title={order.payment?"Tus ideas están en marcha.":"Tres formas de contar tu idea."} description={order.payment?"Cada pieza tiene su propio ritmo. Aquí puedes seguirlas y volver cuando quieras.":"Revisa el enfoque y ajusta los textos. Guardaremos exactamente lo que apruebes."}/>
      <div className="order-progress">{["Propuesta","Aprobación y pago","Generación","Tu contenido"].map((s,i)=>{
        const step=order.state==="completed"||order.state==="partial"?3:order.payment?.state==="settled"?2:order.state==="draft"?0:1;
        return <div className={i<=step?"active":""} key={s}><span>{i<step?<Check size={13}/>:i+1}</span>{s}</div>;
      })}</div>
      <div className="proposal-grid">{order.proposals.map((p,i)=>{
        const item=order.items[i], editable=["draft","quoted"].includes(order.state);
        const url=item?.previewUrl??item?.resultUrl;
        return <article className="panel proposal-card" key={i}><div className="proposal-visual">{url?<img src={url} alt={p.title}/>:<div className={"visual-placeholder placeholder-"+i}><span>{String(i+1).padStart(2,"0")}</span>{order.payment?<><LoaderCircle size={25} className={item?.state==="failed"||item?.state==="unknown"?"":"spin"}/><small>{item?.state==="failed"?"La generación falló":item?.state==="unknown"?"Estamos revisando esta pieza":order.payment.state==="settled"?"Preparando tu imagen":"Confirmando tu pago"}</small></>:<><Sparkles size={25}/><small>Tu imagen se genera después de aprobar</small></>}</div>}</div>
          <div className="proposal-content"><span className="eyebrow">PIEZA {String(i+1).padStart(2,"0")}</span><h3>{p.title}</h3><label className="field"><span>Texto para acompañar</span><textarea rows={5} disabled={!editable||!!busy} value={p.caption} onChange={e=>editProposal(i,"caption",e.target.value)}/></label>
          <details><summary>Dirección visual <ChevronRight size={14}/></summary><textarea rows={6} disabled={!editable||!!busy} value={p.prompt} onChange={e=>editProposal(i,"prompt",e.target.value)}/></details>
          {url&&<div className="asset-actions"><a href={item?.downloadUrl??url} target="_blank" rel="noreferrer" className="button dark small"><Download size={14}/> Descargar</a><button className="icon-button" aria-label="Copiar texto" onClick={()=>{navigator.clipboard.writeText(p.caption).then(()=>setNotice("Texto copiado.")).catch(()=>setError("Selecciona el texto para copiarlo."));}}><Copy size={16}/></button></div>}
        </div></article>;
      })}</div>
      <div className="panel purchase-panel"><div><div className="purchase-title"><ShieldCheck size={21}/><h3>{labels[order.state]??order.state}</h3></div>
        {order.quote?<div className="cost-breakdown"><span>Generación <strong>{money(order.quote.baseAtomic)} USDC</strong></span><span>Brifuna · 0,5 % <strong>{money(order.quote.feeAtomic)} USDC</strong></span><span className="total">Total <strong>{money(order.quote.totalAtomic)} USDC</strong></span></div>:<p>Confirmaremos el coste de ReelMotion + 0,5 % antes de que firmes el pago.</p>}
        {order.quote?.seller&&<div className="seller-details"><strong>Vendedor de esta cotización: {order.quote.seller.businessName}</strong>
          <span>Self Agent ID #{order.quote.seller.selfAgentId} · Autorización de Odeleite incluida en tu aprobación.</span>
          <details><summary>Ver cuenta y wallet receptora</summary><span>{order.quote.seller.payTo}</span>
            <a href={order.quote.seller.verificationUrl} target="_blank" rel="noreferrer">Consultar vigencia en Odeleite</a>
            <small>Prueba de autorización de la cuenta y control de las llaves. No es verificación legal del negocio.</small></details></div>}
        {order.payment?.txHash&&<a className="text-link" href={"https://celoscan.io/tx/"+order.payment.txHash} target="_blank" rel="noreferrer">Ver comprobante de pago <ArrowUpRight size={14}/></a>}
        {order.refundPendingAtomic!=="0"&&<p className="refund-note">Reembolso pendiente: {money(order.refundPendingAtomic)} USDC por las piezas que fallaron.</p>}
      </div>{!order.payment&&order.state!=="cancelled"&&<div className="purchase-actions">{["draft","quoted"].includes(order.state)&&<button className="button outline" disabled={!!busy} onClick={saveProposals}>Guardar ajustes</button>}{["quoted","approved","authorized"].includes(order.state)&&<button className="button outline" disabled={!!busy} onClick={refreshQuote}>Actualizar cotización</button>}<button className="button accent-bg" disabled={!!busy} onClick={buy}>Aprobar y generar <ArrowUpRight size={17}/></button><small>Tu wallet confirmará el contenido y el pago.</small></div>}</div>
    </>}
    </>}
  </Shell>;
}

function Shell({children,view,onView,brandName,email,onLogout,headerAction}:{children:React.ReactNode;view:View;onView:(v:View)=>void;brandName?:string;email?:string;onLogout?:()=>void;headerAction:React.ReactNode}){
  return <div className="studio"><aside className="sidebar"><Logo/><div className="workspace-label">TU ESPACIO CREATIVO</div><nav><button className={view==="overview"?"selected":""} onClick={()=>onView("overview")}><LayoutGrid size={18}/> Mi estudio</button><button className={view==="brand"?"selected":""} onClick={()=>onView("brand")}><Palette size={18}/> Mi marca</button><button className={view==="create"?"selected":""} onClick={()=>onView("create")}><Sparkles size={18}/> Crear un lote</button></nav><div className="sidebar-bottom"><div className="sidebar-tip"><span>✳</span><p>Las buenas ideas<br/>merecen salir.</p></div><div className="profile"><span className="avatar">{(brandName||email||"B").slice(0,1).toUpperCase()}</span><div><strong>{brandName||"Tu espacio"}</strong><small>{email||"Hecho para tu próxima idea"}</small></div>{onLogout&&<button aria-label="Cerrar sesión" onClick={onLogout}><LogOut size={16}/></button>}</div></div></aside><div className="studio-main"><header className="studio-topbar"><span>Mi estudio <ChevronRight size={13}/> <strong>{view==="brand"?"Mi marca":view==="create"?"Nuevo lote":view==="order"?"Mi lote":"Vista general"}</strong></span>{headerAction}</header><main className="studio-content">{children}</main><footer className="studio-footer"><span>Creado con intención. Coordinado por Brifuna.</span><span>Generación + 0,5 %. Siempre.</span></footer></div></div>;
}
function PageTitle({eyebrow,title,description}:{eyebrow:string;title:string;description:string}){
  return <div className="page-title"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>;
}
function Field({label,value,onChange,placeholder,multiline,maxLength=400}:{label:string;value:string;onChange:(v:string)=>void;placeholder?:string;multiline?:boolean;maxLength?:number}){
  return <label className="field"><span>{label}</span>{multiline?<textarea rows={4} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} maxLength={maxLength} required/>:<input value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} maxLength={maxLength} required/>}</label>;
}
function Overview({brand,orders,onNew,onOpen}:{brand:Brand;orders:Order[];onNew:()=>void;onOpen:(o:Order)=>void}){
  return <><PageTitle eyebrow="MENOS PENDIENTES. MÁS POSIBILIDADES." title={brand.name?"Un buen día para crear.":"Tu próxima idea vive aquí."} description={brand.name?"Este es el espacio creativo de "+brand.name+". Dale una nueva historia a tu marca.":"Guarda tu marca una vez. Crea con su esencia cada vez."}/>
    <section className="studio-banner"><div><span className="eyebrow">HAZLE ESPACIO A LO QUE SIGUE</span><h2>Una idea tuya.<br/>Tres nuevas posibilidades.</h2><p>Imágenes y textos que parten de tu marca,<br/>con tu aprobación en cada lote.</p><button className="button dark" onClick={onNew}>Crear un lote <ArrowUpRight size={17}/></button></div><div className="banner-art"><Artwork variant={2}/><span className="banner-star">✳</span><small>Un poco de intención cambia todo.</small></div></section>
    <div className="section-heading"><div><h2>Tus lotes</h2><span>De una buena intención a algo que puedes compartir.</span></div><span className="count-badge">{orders.length}</span></div>
    {orders.length?<div className="orders-list">{orders.map(o=><button key={o.id} className="panel order-row" onClick={()=>onOpen(o)}><span className="order-icon"><LayoutGrid size={20}/></span><div><strong>{o.brief.slice(0,80)}</strong><small>{new Date(o.createdAt).toLocaleDateString("es-MX",{day:"numeric",month:"short"})} · 3 piezas</small></div><span className={"state-badge "+(o.state==="completed"?"complete":"")}>{labels[o.state]??o.state}</span><ArrowUpRight size={17}/></button>)}</div>:<div className="empty-state"><div className="empty-icon"><ImagePlus size={26}/></div><h3>El primer lote siempre empieza con una idea.</h3><p>Cuéntanos qué quieres compartir.<br/>Nos encargamos de ponerlo en movimiento.</p><button className="text-link" onClick={onNew}>Crear mi primer lote <ArrowRight size={16}/></button></div>}
    <div className="studio-promises"><span><ShieldCheck size={17}/> Tú apruebas antes de pagar</span><span><Wallet size={17}/> Tu wallet, bajo tu control</span><span><Clock3 size={17}/> Vuelve cuando quieras</span></div>
  </>;
}
function StudioPreview(){
  const [view,setView]=useState<View>("overview");
  return <Shell view={view} onView={setView} headerAction={<Link href="/" className="button dark small">Conocer Brifuna <ArrowUpRight size={15}/></Link>}>
    <div className="message preview"><Sparkles size={17}/> Vista de presentación. El acceso a cuentas estará disponible en breve.</div>
    {view==="overview"?<Overview brand={emptyBrand} orders={[]} onNew={()=>setView("create")} onOpen={()=>{}}/>:
      <><PageTitle eyebrow={view==="brand"?"TU IDENTIDAD, COMO PUNTO DE PARTIDA":"EL SIGUIENTE PASO"} title={view==="brand"?"Cada marca tiene algo propio.":"Tu idea merece salir."} description="En cuanto esté disponible el acceso, podrás guardar tu marca y preparar tu primer lote."/><section className="preview-gallery">{[0,1,2].map(i=><div key={i}><Artwork variant={i}/><small>Ejemplo de dirección visual · {i+1}</small></div>)}</section><Link href="/" className="button outline">Cómo funciona <ArrowRight size={16}/></Link></>}
  </Shell>;
}
