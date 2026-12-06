import Link from "next/link";
export function Logo() {
  return <Link href="/" className="logo" aria-label="Brifuna, inicio"><span className="logo-mark"><i/><i/><i/></span>brifuna<span className="logo-period">.</span></Link>;
}
export function Artwork({ variant }: { variant: number }) {
  return <div className={"artwork art-" + variant} aria-label="Composición ilustrativa de una campaña">
    {variant === 0 ? <><span className="art-orbit"/><span className="art-orbit second"/><div className="art-word">un poco<br/><em>de calma.</em></div><span className="art-foot">HAZ ESPACIO PARA LO BUENO</span></> :
      variant === 1 ? <><span className="sun-shape"/><span className="wave-shape"/><div className="art-word">a tu<br/><em>ritmo.</em></div><span className="art-foot">LAS COSAS BUENAS TOMAN SU TIEMPO</span></> :
      <><span className="flower-shape">✳</span><div className="art-word">algo<br/><em>florece.</em></div><span className="art-foot">EMPIEZA POR UNA IDEA</span></>}
  </div>;
}
