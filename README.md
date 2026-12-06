# Brifuna

Un estudio creativo para pequeñas marcas: un brief produce tres propuestas; el cliente revisa los textos, aprueba el contenido y paga un lote de tres imágenes.

**Estado:** implementación local, con build verificado. Las compras reales requieren configurar servicios, aplicar la migración del backend y completar el canario mainnet. La vista sin credenciales está identificada como presentación y no simula compras ni generaciones.

## Arranque

Requiere Node 22 y npm.

    npm ci
    cp .env.example .env.local
    npm run dev

Abre http://localhost:3003. Configura NEXT_PUBLIC_PRIVY_APP_ID con la misma aplicación Privy del backend y permite este origen en su dashboard. PAYGRID_API_URL apunta al backend, normalmente http://localhost:3001 en desarrollo. El navegador utiliza el proxy del mismo origen; no recibe credenciales de ReelMotion, Self o del facilitador.

    npm test
    npm run typecheck
    npm run build

## Backend

El backend se implementa en [Paygrid](https://github.com/PsyLabsWeb3/paygrid), rama codex/brifuna-mvp. Para esta implementación se creó un worktree separado; el checkout original de Paygrid permanece sin cambios.

La guía BRIFUNA.md de esa rama describe la migración, los dos workers, las variables, la recuperación de tareas y la confirmación de reembolsos.

Rutas utilizadas: GET/POST /api/brifuna/brand, POST /references, GET/POST /orders, GET /orders/:id y POST /orders/:id/{proposals,quote,approve,prepare,purchase,cancel}.

## Precio y pago

- Generación de ReelMotion + **0,5 %**, sin mínimo.
- Un crédito de ReelMotion se presupuesta a 0,01 USD. Se comprueba el catálogo antes de cobrar.
- Comisión en unidades atómicas de USDC: ceil(coste / 200). Un lote de 15 créditos: 0,15 + 0,00075 = **0,15075 USDC**.
- La cotización dura diez minutos y congela contenido, modelo, pagador, agente y destinatario.
- La aprobación se firma desde la wallet del cliente. El agente operador firma una solicitud que el gateway valida con SelfAgentVerifier en Celo mainnet.
- El pago utiliza x402 v2 exact/EIP-3009 y el facilitador nativo de Celo. El backend nunca obtiene la clave de la wallet del cliente.
- El lote conserva una clave de idempotencia fija. La pantalla de progreso recupera el pedido original.

## Alcance y estado de integraciones

Privy: inicio con correo y wallet integrada. ReelMotion: API REST con cuenta y créditos de Brifuna. Self: identidad del agente operador, separada de la identidad del cliente.

Altana permanece desactivado hasta demostrar un pago desde una sesión de la smart wallet, liquidación por el facilitador nativo y rechazo después de revocar. No se afirma que el límite x402 sea onchain. La versión actual usa pagos firmados por el cliente mediante Privy.

Las imágenes finales se archivan en almacenamiento privado. Sus enlaces de previsualización y descarga caducan; volver a abrir el pedido genera enlaces nuevos. Una generación fallida da lugar a un reembolso pendiente registrado; un operador lo paga desde la wallet receptora y confirma su recibo mediante el CLI del backend.

El catálogo actual usa nano-banana-2, 1:1, y el worker consulta tareas cada cinco segundos. Videos, programación y publicación en redes quedan fuera de esta versión.

## Despliegue y candidatura

Antes de probar el dashboard, comprobar que `GET https://api.celopaygrid.xyz/api/brifuna/capabilities` devuelve JSON del módulo. Un `404 Not Found` en texto indica que ese backend todavía no expone Brifuna: desplegar la imagen de la rama `codex/brifuna-mvp` siguiendo `BRIFUNA.md`, o apuntar `PAYGRID_API_URL` al backend correcto. En producción, usar `PAYGRID_API_URL=https://api.celopaygrid.xyz` sin añadir `/api/brifuna`; el proxy añade la ruta.

Vercel debe apuntar a este repositorio con las variables de .env.example. El dominio previsto es brifuna.celopaygrid.xyz. El frontend está preparado; este trabajo no configura DNS ni publica una candidatura.

Antes del canario: registrar un PayTo exclusivo de Brifuna en Loops y publicar el repositorio; revisar los borradores antes de enviarlos. Configurar las identidades ERC-8004 y Self con sus direcciones reales. El endpoint /.well-known/agent-registration.json ofrece metadatos de registro; declara active=false y x402Support=false mientras no se haya validado el servicio público.

## Dependencias

Se usa Privy 3.52.2, Next 16.5.0, React 19.3.1 y x402 2.32.0. La auditoría del frontend mantiene una alerta transitiva de Zod a través de WalletConnect/Reown; npm solo propone degradar Privy de forma incompatible. No se aplicó esa degradación ni se modificó a ciegas la versión mayor de Zod.
