<template>
  <div
    class="min-h-screen flex items-center justify-center bg-gray-50 px-4"
    data-testid="partner-login-page"
  >
    <div class="max-w-md w-full text-center">
      <p v-if="!error" class="text-base text-black">Signing you in…</p>
      <template v-else>
        <h2 class="text-2xl font-bold text-black">Could not sign you in</h2>
        <p class="mt-4 text-base text-black leading-relaxed">{{ error }}</p>
        <p class="mt-6 text-xs text-grey">
          Please go back to your school's site and open Gurukul again.
        </p>
      </template>
    </div>
  </div>
</template>

<script>
import PartnerAPI from "@/services/API/partner.js";
import {
  clearSessionTokens,
  storeSessionTokens,
} from "@/services/API/session.js";

// A partner (e.g. Kendriya Vidyalaya) logs the student in on its own site,
// gets a one-time link to this page from portal-backend, and sends the
// student here. We swap the code for session tokens, keep them as cookies
// (like a Gurukul sign-in), and open Gurukul.
export default {
  name: "PartnerLogin",
  props: {
    code: {
      type: String,
      default: "",
    },
  },
  data() {
    return { error: null };
  },
  async mounted() {
    // Keep the one-time code out of the browser history.
    window.history.replaceState(null, "", window.location.pathname);

    if (!this.code) {
      this.error = "This link is incomplete.";
      return;
    }
    try {
      const tokens = await PartnerAPI.exchangeCode(this.code);
      // Drop any earlier user's session before storing this student's.
      clearSessionTokens();
      storeSessionTokens(tokens, { persist: true });
      window.location.replace(import.meta.env.VITE_APP_GURUKUL_BASE_URL);
    } catch (err) {
      const detail = err.response?.data?.detail;
      this.error =
        typeof detail === "string"
          ? `${detail}.`
          : "Something went wrong. Please try again.";
    }
  },
};
</script>
