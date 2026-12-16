import { fastAPIClient } from "./rootClient";
import { partnerExchangeEndpoint } from "./endpoints";

export default {
  /** Swap a partner login code (from /partner?code=...) for session tokens. */
  async exchangeCode(code) {
    const response = await fastAPIClient.post(partnerExchangeEndpoint, {
      code,
    });
    return response.data;
  },
};
