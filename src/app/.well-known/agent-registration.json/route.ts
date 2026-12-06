export function GET() {
  const app=process.env.NEXT_PUBLIC_APP_URL??"https://brifuna.celopaygrid.xyz";
  const wallet=process.env.BRIFUNA_AGENT_WALLET;
  const agentId=process.env.BRIFUNA_ERC8004_AGENT_ID;
  return Response.json({
    type:"https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
    name:"Brifuna", description:"Agente creativo que prepara y entrega lotes aprobados de tres imágenes con textos. Compra protegida por Self Agent ID y pagos x402 en Celo.",
    services:[{name:"web",endpoint:app}],
    x402Support:false, active:false,
    registrations:agentId?[{agentId,agentRegistry:"eip155:42220:0x8004A169FB4a3325136EB29fA0ceB6D2e539a432"}]:[],
    ...(wallet?{agentWallet:wallet}:{}),
  },{headers:{"Cache-Control":"no-store"}});
}
