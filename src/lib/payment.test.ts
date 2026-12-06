import test from "node:test";
import assert from "node:assert/strict";
import type { PaymentRequired } from "@x402/core/types";
import { assertTerms, signPayment } from "./payment";
import { decodePaymentSignatureHeader } from "@x402/core/http";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import type { EIP1193Provider } from "viem";
import { money, type Quote } from "./types";
const quote={asset:"0xcebA9300f2b948710d2653dD7B07f33A8B32118C",payTo:"0x0000000000000000000000000000000000000003",totalAtomic:"150750"} as Quote;
const resource="https://api.example/api/brifuna/orders/order-id/purchase";
const required:PaymentRequired={x402Version:2,resource:{url:resource},accepts:[{
  network:"eip155:42220",scheme:"exact",asset:quote.asset,payTo:quote.payTo,amount:quote.totalAtomic,
  maxTimeoutSeconds:120,extra:{assetTransferMethod:"eip3009",name:"USDC",version:"2"},
}]};
test("shows micro-USDC fees without losing precision",()=>{
  assert.equal(money("150750"),"0.15075");assert.equal(money("1000000"),"1");assert.equal(money("1"),"0.000001");
});
test("official x402 client signs the exact USDC payment through the customer's wallet",async()=>{
  const account=privateKeyToAccount(generatePrivateKey());
  const customerQuote={...quote,payer:account.address};
  let signatures=0;
  const provider={request:async(input:{method:string;params:unknown[]})=>{
    if(input.method==="eth_chainId")return"0xa4ec";
    if(input.method!=="eth_signTypedData_v4")throw new Error("Unexpected wallet method: "+input.method);
    signatures++;
    const data=JSON.parse(input.params[1] as string);
    return account.signTypedData(data);
  }} as unknown as EIP1193Provider;
  const encoded=await signPayment(required,customerQuote,provider);
  const payload=decodePaymentSignatureHeader(encoded);
  const authorization=(payload.payload as {authorization:{from:string;to:string;value:string}}).authorization;
  assert.equal(signatures,1);assert.equal(authorization.from,account.address);
  assert.equal(authorization.to.toLowerCase(),quote.payTo.toLowerCase());assert.equal(authorization.value,"150750");
});
test("rejects payment challenges with changed network, recipient, amount, token or resource",()=>{
  assert.doesNotThrow(()=>assertTerms(required,quote,resource));
  for(const change of [{network:"eip155:1"},{payTo:"0x0000000000000000000000000000000000000004"},{amount:"150751"},{asset:"0x0000000000000000000000000000000000000005"},{maxTimeoutSeconds:3600}]){
    const tampered=structuredClone(required);Object.assign(tampered.accepts[0],change);
    assert.throws(()=>assertTerms(tampered,quote,resource));
  }
  assert.throws(()=>assertTerms(required,quote,"https://different.example/purchase"));
});
