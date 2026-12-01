// Solo datos públicos. El Monitor es público y muestra únicamente datos ficticios.
export const CONFIG = {
  // Invoke URL de pc35-http-api (HTTP API de API Gateway), sin "/" final.
  API_BASE: "https://knz1u5xv4c.execute-api.us-east-1.amazonaws.com",
  // URL de la API Gateway WebSocket (incluye la etapa). Sin tickets ni JWT.
  WS_URL: "wss://eqeuh90a11.execute-api.us-east-1.amazonaws.com/prod",
  TIMEOUT_MS: 15000,
  PAGINA: 10,
  MAX_EVENTOS: 20,
  RECONEXION_MIN_MS: 1000,
  RECONEXION_MAX_MS: 30000,
};
