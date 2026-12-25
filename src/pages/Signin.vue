<template>
  <div v-if="isLoading || isSubmitting" class="h-full w-full fixed z-50">
    <div class="flex mx-auto w-full h-full">
      <inline-svg
        class="text-black text-4xl m-auto animate-spin h-20 w-20"
        :src="loadingSpinnerSvg"
      />
    </div>
  </div>
  <LocalePicker :options="getLocaleOptions" />
  <div
    class="flex w-full h-28 justify-evenly md:w-4/5 md:h-32 xl:w-3/4 mx-auto mt-20"
  >
    <template v-for="(image, index) in $store.state.images" :key="index">
      <img :src="image" />
    </template>
  </div>

  <div class="flex flex-col mx-auto my-auto h-full py-10" v-bind="$attrs">
    <!-- different input components -->
    <div
      v-for="(authType, index) in auth_type"
      :key="`id-${index}`"
      class="mx-auto w-56 my-2"
    >
      <NumberEntry
        v-if="isEntryNumber(authType)"
        ref="numberEntry"
        :isTypeSignIn="is_type_signin"
        :label="numberEntryParameters.label"
        :placeholder="numberEntryParameters.placeholder"
        :isRequired="numberEntryParameters.required"
        :maxLengthOfEntry="numberEntryParameters.maxLengthOfEntry"
        :dbKey="numberEntryParameters.key"
        @update="updateUserInformation"
        @resetInvalidLoginMessage="resetInvalidLoginMessage"
        :invalid="isInvalidLoginMessageShown"
        data-testid="auth-id-input"
      />
      <PhoneNumberEntry
        v-if="isEntryPhoneNumber(authType)"
        ref="phoneNumberEntry"
        :label="phoneNumberEntryParameters.label"
        :placeholder="phoneNumberEntryParameters.placeholder"
        :isRequired="phoneNumberEntryParameters.required"
        :dbKey="phoneNumberEntryParameters.key"
        @update="updateUserInformation"
        data-testid="auth-phone-input"
        :disabled="showOTPFlow"
      />
      <Datepicker
        v-if="isEntryDate(authType)"
        ref="dateEntry"
        :label="dateEntryParameters.label"
        :isRequired="dateEntryParameters.required"
        :dbKey="dateEntryParameters.key"
        @update="updateUserInformation"
        data-testid="auth-date-input"
      />
      <CodeEntry
        v-if="isEntryCode(authType)"
        ref="codeEntry"
        :label="codeEntryParameters.label"
        :isRequired="codeEntryParameters.required"
        :maxLengthOfEntry="codeEntryParameters.maxLengthOfEntry"
        :dbKey="codeEntryParameters.key"
        @update="updateUserInformation"
        data-testid="auth-code-input"
        @resetInvalidLoginMessage="resetInvalidLoginMessage"
        :invalid="isInvalidLoginMessageShown"
      />
    </div>

    <!-- invalid login message -->
    <span
      v-html="invalidLoginMessage"
      v-if="isInvalidLoginMessageShown"
      class="text-red text-sm text-center font-bold mt-[10px]"
    />

    <!-- OTP Flow for PH auth type -->
    <div v-if="showOTPFlow" class="mx-auto w-56">
      <!-- OTP input field -->
      <div v-if="isOTPSent" class="mb-4">
        <p class="text-base mb-2 text-left font-semibold">
          Enter OTP sent to your phone
        </p>
        <input
          v-model="OTPCode"
          type="text"
          inputmode="numeric"
          pattern="[0-9]*"
          placeholder="Enter OTP"
          class="border py-2 px-2 w-56 rounded mx-auto border-grey text-center block"
          maxlength="6"
        />
      </div>

      <!-- Request OTP button -->
      <button
        v-if="!isOTPSent"
        @click="sendOTP"
        class="mt-[10px] bg-primary hover:bg-primary-hover disabled:bg-primary-hover text-white text-base mx-auto w-48 p-2 rounded shadow-md block"
        :disabled="!phoneVerified || isSubmitting"
      >
        Send OTP
      </button>

      <!-- Verify OTP button -->
      <button
        v-if="isOTPSent"
        @click="verifyOTP"
        class="mt-[10px] bg-primary hover:bg-primary-hover disabled:bg-primary-hover text-white text-base mx-auto w-48 p-2 rounded shadow-md block"
        :disabled="OTPCode.length < 4 || isSubmitting"
      >
        Verify OTP
      </button>

      <!-- Resend OTP button -->
      <button
        v-if="isOTPSent && resendOTPTimeLimit === 0"
        @click="sendOTP"
        class="mt-[10px] bg-gray-500 hover:bg-gray-600 text-white text-base mx-auto w-48 p-2 rounded shadow-md block"
        :disabled="isSubmitting"
      >
        Resend OTP
      </button>

      <!-- Countdown timer -->
      <p
        v-if="isOTPSent && resendOTPTimeLimit > 0"
        class="text-center mt-2 text-gray-600"
      >
        Resend OTP in {{ formattedResendTimer }}
      </p>

      <!-- OTP response message -->
      <p
        v-if="displayOTPMessage.message"
        :class="displayOTPMessageClass"
        class="text-center mt-2 mx-auto w-56"
      >
        {{ displayOTPMessage.message }}
      </p>
    </div>

    <!-- privacy policy checkbox - always shown -->
    <div class="mx-auto w-56">
      <PrivacyPolicyCheckbox v-model="privacyPolicyAccepted" />
    </div>

    <!-- Regular submit button for non-PH auth types -->
    <button
      v-if="!showOTPFlow"
      class="mt-[10px] bg-primary hover:bg-primary-hover disabled:bg-primary-hover text-white text-base mx-auto w-48 p-2 rounded shadow-md"
      :disabled="isSubmitButtonDisabled || isSubmitting"
      @click="authenticate"
    >
      {{ signInButtonLabel }}
    </button>
    <div
      v-show="enable_signup"
      class="mt-[30px] flex w-48 mx-auto justify-between items-center"
    >
      <hr class="w-20 text-grey" />
      <p class="text-grey font-roboto text-sm opacity-40">or</p>
      <hr class="w-20 text-grey" />
    </div>

    <!-- signup button -->
    <button
      v-show="enable_signup"
      @click="redirectToSignUp"
      class="mt-[20px] mx-auto pt-2 text-primary text-base text"
      data-testid="signup-button"
      v-html="signUpText"
    />
  </div>
</template>
<script>
import useAssets from "@/assets/assets.js";

import NumberEntry from "@/components/NumberEntry.vue";
import Datepicker from "@/components/Datepicker.vue";
import PhoneNumberEntry from "@/components/PhoneNumberEntry.vue";
import CodeEntry from "@/components/CodeEntry.vue";
import LocalePicker from "@/components/LocalePicker.vue";
import PrivacyPolicyCheckbox from "@/components/PrivacyPolicyCheckbox.vue";

import { authToInputParameters } from "@/services/authToInputParameters";
import {
  validateUser,
  buildStudentVerificationParams,
  pickTokens,
} from "@/services/authValidation.js";
import { redirectToDestination } from "@/services/redirectToDestination";
import { sendSQSMessage } from "@/services/API/sqs";
import { getSessionBatchIdentifier } from "@/services/sessionMetadata";
import TokenAPI from "@/services/API/token";
import UserAPI from "@/services/API/user.js";
import OTPAuth from "@/services/API/otp.js";
import { buildAuthContext } from "@/services/authContext";
import {
  mapVerifyStatusCodeToMessage,
  mapSendStatusCodeToMessage,
} from "@/services/OTPCodes.js";

const assets = useAssets();

export default {
  name: "SignIn",
  inheritAttrs: false,
  components: {
    NumberEntry,
    Datepicker,
    PhoneNumberEntry,
    CodeEntry,
    LocalePicker,
    PrivacyPolicyCheckbox,
  },
  props: {
    is_type_signin: {
      default: true,
      type: Boolean,
    },
    auth_type: {
      default: [],
      type: Array,
    },
    enable_signup: {
      default: false,
      type: Boolean,
    },
    enable_popup: {
      default: false,
      type: Boolean,
    },
  },
  data() {
    return {
      isLoading: false,
      isSubmitting: false,
      loadingSpinnerSvg: assets.loadingSpinnerSvg,
      invalidLoginMessage: "", // message to display when login is invalid
      mounted: false,
      numberEntryParameters: {}, // stores UI parameters for number entry component
      phoneNumberEntryParameters: {}, // stores UI parameters for phone number entry component
      dateEntryParameters: {}, // stores UI parameters for date entry component
      codeEntryParameters: {}, // stores UI parameters for code entry component
      userInformation: {}, // stores data about the user
      privacyPolicyAccepted: true, // privacy policy checkbox state (default: checked)
      // OTP-related states
      showOTPFlow: false, // whether to show OTP input and verification
      isOTPSent: false, // whether OTP has been sent
      OTPCode: "", // OTP entered by user
      displayOTPMessage: { message: "", status: "" }, // OTP service messages
      resendOTPTimeLimit: 60, // countdown timer for resend
      OTPInterval: null, // timer interval
      phoneVerified: false, // whether phone number is verified in database
      pendingTokenIdentifiers: null, // token identifiers captured before OTP verification
      pendingSessionTokens: null, // session tokens captured before OTP verification
      invalidLoginMessageTranslations: {
        ID: {
          en: "This ID is not registered. Try again",
          hi: "यह आईडी पंजीकृत नहीं है। पुनः प्रयास करें",
        },
        DOB: {
          en: "This date of birth is not registered. Try again",
          hi: "यह जन्मतिथि पंजीकृत नहीं है। पुनः प्रयास करें",
        },
        PH: {
          en: "This phone number is not registered. Try again",
          hi: "यह फ़ोन नंबर पंजीकृत नहीं है। पुनः प्रयास करें",
        },
        CODE: {
          en: "This code is not registered. Try again",
          hi: "यह कोड पंजीकृत नहीं है। पुनः प्रयास करें",
        },
        busy: {
          en: "We could not check your details. Please try again in a minute",
          hi: "हम आपका विवरण जाँच नहीं पाए। कृपया एक मिनट बाद पुनः प्रयास करें",
        },
        locked: {
          en: "Too many wrong tries. Check your date of birth with your teacher and try again after an hour",
          hi: "बहुत बार गलत प्रयास हुआ। अपने शिक्षक से जन्मतिथि की पुष्टि करें और एक घंटे बाद पुनः प्रयास करें",
        },
      },
    };
  },
  mounted() {
    this.mounted = true;
  },
  computed: {
    getLocaleOptions() {
      return this.$store.state.authGroupData &&
        this.$store.state.authGroupData.locale
        ? this.$store.state.authGroupData.locale.split(",")
        : ["English"];
    },

    locale() {
      return this.$store.state.locale;
    },
    /** Returns button text */
    signInButtonLabel() {
      return this.locale == "en" ? "Login" : "लॉग इन";
    },

    /** Returns if sign up flow should be activated */
    isSignupActivated() {
      return this.$store.state.sessionData.activate_signup == "True";
    },

    /** Returns text based on locale */
    signUpText() {
      return this.locale == "en"
        ? "<span>New User?</span> <b> Register Now</b>"
        : "<span>नया छात्र?</span><b>अब रजिस्टर करें। </b>";
    },

    /**
     * Checks if the invalid login message is shown.
     * @returns {boolean} True if the invalid login message is not empty, false otherwise.
     */
    isInvalidLoginMessageShown() {
      return this.invalidLoginMessage != "";
    },

    /**
     * Checks if the entry type is a number.
     * @returns {boolean} True if the entry type is a number, false otherwise.
     */
    checkEntryTypeIsNumber() {
      return Object.keys(this.numberEntryParameters).length != 0;
    },

    /**
     * Checks if the entry type is a date.
     * @returns {boolean} True if the entry type is a date, false otherwise.
     */
    checkEntryTypeIsDate() {
      return Object.keys(this.dateEntryParameters).length != 0;
    },

    /**
     * Checks if the entry type is a phone number.
     * @returns {boolean} True if the entry type is a phone number, false otherwise.
     */
    checkEntryTypeIsPhoneNumber() {
      return Object.keys(this.phoneNumberEntryParameters).length != 0;
    },

    /**
     * Checks if the entry type is a code.
     * @returns {boolean} True if the entry type is a code, false otherwise.
     */
    checkEntryTypeIsCode() {
      return Object.keys(this.codeEntryParameters).length != 0;
    },

    /**
     * Checks if the submit button is disabled.
     * @returns {boolean} True if the submit button is disabled, false otherwise.
     * */
    isSubmitButtonDisabled() {
      if (this.mounted) {
        return !(
          (this.checkEntryTypeIsNumber
            ? this.$refs.numberEntry["0"].isNumberEntryValid
            : true) &&
          (this.checkEntryTypeIsDate
            ? this.$refs.dateEntry["0"].isDateEntryValid
            : true) &&
          (this.checkEntryTypeIsPhoneNumber
            ? this.$refs.phoneNumberEntry["0"].isPhoneNumberEntryValid
            : true) &&
          (this.checkEntryTypeIsCode
            ? this.$refs.codeEntry["0"].isCodeEntryValid
            : true) &&
          this.privacyPolicyAccepted
        );
      }
      return true;
    },
    /** Check if auth type includes phone number authentication */
    includesPhoneAuth() {
      return this.auth_type.includes("PH");
    },

    /** Format for the resend timer */
    formattedResendTimer() {
      const minutes = Math.floor(this.resendOTPTimeLimit / 60);
      let seconds = this.resendOTPTimeLimit % 60;
      if (seconds < 10) {
        seconds = `0${seconds}`;
      }
      return `${minutes}:${seconds}`;
    },

    /** CSS classes for OTP message display */
    displayOTPMessageClass() {
      return this.displayOTPMessage.status === "failure"
        ? "text-red-600 text-sm"
        : "text-primary text-sm";
    },
  },
  methods: {
    getBatch() {
      return getSessionBatchIdentifier(this.$store.state.sessionData || {});
    },

    getEnteredUserId() {
      if ("code" in this.userInformation) {
        return this.userInformation["code"];
      }
      if ("teacher_id" in this.userInformation) {
        return this.userInformation["teacher_id"];
      }
      if ("candidate_id" in this.userInformation) {
        return this.userInformation["candidate_id"];
      }
      if ("phone" in this.userInformation) {
        return this.userInformation["phone"];
      }

      return this.userInformation["student_id"];
    },

    buildTokenIdentifiers(identifierBundle, fallbackUserId) {
      return {
        student_id: identifierBundle.student_id ?? null,
        apaar_id: identifierBundle.apaar_id ?? null,
        teacher_id:
          identifierBundle.teacher_id ??
          this.userInformation["teacher_id"] ??
          null,
        candidate_id:
          identifierBundle.candidate_id ??
          this.userInformation["candidate_id"] ??
          null,
        school_code:
          identifierBundle.school_code ??
          this.userInformation["school_code"] ??
          this.userInformation["code"] ??
          null,
        user_id:
          identifierBundle.user_id ??
          this.userInformation["user_id"] ??
          fallbackUserId,
        display_id: identifierBundle.display_id ?? fallbackUserId ?? null,
        display_id_type: identifierBundle.display_id_type ?? null,
      };
    },

    syncUserInformationWithTokenIdentifiers(tokenIdentifiers) {
      if (tokenIdentifiers.student_id) {
        this.userInformation["student_id"] = tokenIdentifiers.student_id;
      }
      if (tokenIdentifiers.apaar_id) {
        this.userInformation["apaar_id"] = tokenIdentifiers.apaar_id;
      }

      this.userInformation["user_id"] = tokenIdentifiers.user_id;
      this.userInformation["display_id"] = tokenIdentifiers.display_id;
      this.userInformation["display_id_type"] =
        tokenIdentifiers.display_id_type;
    },

    buildAuthContextForToken(tokenIdentifiers) {
      return buildAuthContext({
        userInformation: this.userInformation,
        identifiers: tokenIdentifiers,
        group: this.$store.state.authGroupData.name,
        userType: this.$store.state.authGroupData.input_schema.user_type,
      });
    },

    /** Keeps the tokens returned by verify; Gurukul also gets them as cookies */
    storeSessionTokens(tokens) {
      return TokenAPI.storeSessionTokens(tokens, {
        persist: this.$store.state.platform == "gurukul",
      });
    },

    /** Resets the invalid login message to empty string */
    resetInvalidLoginMessage() {
      this.invalidLoginMessage = "";
    },

    /**
     * Finds the entry type based on the provided authentication type.
     * @param {string} authType - The authentication type.
     * @returns {string|undefined} The entry type corresponding to the authentication type, or undefined if not found.
     */
    findEntryType(authType) {
      return Object.keys(authToInputParameters).find((key) =>
        Object.values(authToInputParameters[key]).includes(authType)
      );
    },

    /**
     * Retrieves the UI parameters for the given authentication type.
     * @param {string} authType - The authentication type.
     * @returns {object|undefined} The UI parameters corresponding to the authentication type, or undefined if not found.
     */
    getUIParameters(authType) {
      const localeData =
        this.$store.state.authGroupData &&
        this.$store.state.authGroupData.locale_data &&
        this.$store.state.authGroupData.locale_data[this.locale]
          ? this.$store.state.authGroupData.locale_data[this.locale]
          : null;

      if (!localeData) {
        return undefined;
      }

      return localeData[authType];
    },

    /**
     * Checks if the entry type for the given authentication type is "number".
     * @param {string} authType - The authentication type.
     * @returns {boolean} True if the entry type is "number", false otherwise.
     */
    isEntryNumber(authType) {
      if (this.findEntryType(authType) == "number") {
        this.numberEntryParameters = this.getUIParameters(authType);
        return true;
      }
      return false;
    },

    /**
     * Checks if the entry type for the given authentication type is "phoneNumber".
     * @param {string} authType - The authentication type.
     * @returns {boolean} True if the entry type is "phoneNumber", false otherwise.
     */
    isEntryPhoneNumber(authType) {
      if (this.findEntryType(authType) == "phoneNumber") {
        this.phoneNumberEntryParameters = this.getUIParameters(authType);
        return true;
      }
      return false;
    },

    /**
     * Checks if the entry type for the given authentication type is "date".
     * @param {string} authType - The authentication type.
     * @returns {boolean} True if the entry type is "date", false otherwise.
     */
    isEntryDate(authType) {
      if (this.findEntryType(authType) == "date") {
        this.dateEntryParameters = this.getUIParameters(authType);
        return true;
      }
      return false;
    },

    /**
     * Checks if the entry type for the given authentication type is "code".
     * @param {string} authType - The authentication type.
     * @returns {boolean} True if the entry type is "code", false otherwise.
     */
    isEntryCode(authType) {
      if (this.findEntryType(authType) == "code") {
        this.codeEntryParameters = this.getUIParameters(authType);
        return true;
      }
      return false;
    },

    /**
     * Updates the user information object with the provided value for the specified database key.
     * @param {string} value - The value to update.
     * @param {string} dbKey - The key corresponding to the user information field in the database.
     */
    updateUserInformation(value, dbKey) {
      this.userInformation[dbKey] = value;
    },

    /** Send OTP to verified phone number */
    async sendOTP() {
      if (
        this.isSubmitting ||
        !this.phoneVerified ||
        !this.userInformation.phone
      )
        return;

      this.isSubmitting = true;
      try {
        const response = await OTPAuth.sendOTP(
          parseInt(this.userInformation.phone)
        );

        this.displayOTPMessage = mapSendStatusCodeToMessage(
          response.data.message
        );

        if (this.displayOTPMessage.status === "success") {
          this.isOTPSent = true;
          this.resendOTPTimeLimit = 60;
          this.startResendTimer();
        }
      } catch (error) {
        console.error("Send OTP error:", error);
        this.displayOTPMessage = {
          message: "Failed to send OTP. Please try again.",
          status: "failure",
        };
      } finally {
        this.isSubmitting = false;
      }
    },

    /** Verify OTP entered by user */
    async verifyOTP() {
      if (this.isSubmitting || !this.OTPCode || !this.userInformation.phone) {
        return;
      }

      this.isSubmitting = true;
      try {
        const otpStatusCode = await this.confirmOTP();

        if (otpStatusCode === 200) {
          // OTP verified successfully, proceed with authentication
          this.displayOTPMessage = {
            message: "OTP verified successfully!",
            status: "success",
          };

          // Proceed with final authentication and redirection
          await this.completePhoneAuthentication();
        } else {
          this.displayOTPMessage = mapVerifyStatusCodeToMessage[
            otpStatusCode
          ] || {
            message: "Invalid OTP. Please try again.",
            status: "failure",
          };
        }
      } catch (error) {
        console.error("Verify OTP error:", error);
        this.displayOTPMessage = {
          message: "Failed to verify OTP. Please try again.",
          status: "failure",
        };
      } finally {
        this.isSubmitting = false;
      }
    },

    /**
     * Students confirm the OTP through the backend verify route, which then
     * issues validated tokens. Other user types still use the OTP service directly.
     * @returns {Promise<number>} OTP status code, 200 on success
     */
    async confirmOTP() {
      const authGroupData = this.$store.state.authGroupData;
      if (authGroupData.input_schema.user_type === "student") {
        const result = await UserAPI.verifyStudent({
          ...buildStudentVerificationParams(
            this.auth_type,
            this.userInformation,
            authGroupData.id,
            authGroupData.name,
            this.$store.state.sessionData?.session_id
          ),
          otp: this.OTPCode,
        });
        if (result.is_valid) {
          this.pendingSessionTokens = pickTokens(result);
          return 200;
        }
        return result.otp_status_code ?? 0;
      }

      const response = await OTPAuth.verifyOTP(
        parseInt(this.userInformation.phone),
        this.OTPCode
      );
      return response.data.statusCode;
    },

    /** Complete phone authentication after OTP verification */
    async completePhoneAuthentication() {
      try {
        const fallbackUserId = this.userInformation.phone || "";
        const tokenIdentifiers = this.pendingTokenIdentifiers || {
          student_id: this.userInformation["student_id"] ?? null,
          apaar_id: this.userInformation["apaar_id"] ?? null,
          teacher_id: this.userInformation["teacher_id"] ?? null,
          candidate_id: this.userInformation["candidate_id"] ?? null,
          school_code:
            this.userInformation["school_code"] ??
            this.userInformation["code"] ??
            null,
          user_id: this.userInformation["user_id"] ?? fallbackUserId,
          display_id: this.userInformation["display_id"] ?? fallbackUserId,
          display_id_type: this.userInformation["display_id_type"] ?? null,
        };
        const canonicalUserId = tokenIdentifiers.user_id || fallbackUserId;

        if (!canonicalUserId) {
          throw new Error("Missing canonical user identifier for OTP flow");
        }

        const authContext = this.buildAuthContextForToken(tokenIdentifiers);
        this.storeSessionTokens(this.pendingSessionTokens);

        if (this.enable_popup) {
          if (this.$store.state.sessionData.session_id != null) {
            await UserAPI.postUserSessionActivity(
              canonicalUserId,
              "sign-in",
              this.$store.state.sessionData.session_id,
              this.$store.state.authGroupData.input_schema.user_type,
              this.$store.state.sessionData.session_occurrence_id
            );
          }

          await sendSQSMessage(
            "sign-in",
            "", // deprecated sub_type
            this.$store.state.platform,
            this.$store.state.platform_id,
            canonicalUserId,
            this.auth_type.toString(),
            this.$store.state.authGroupData.name,
            this.$store.state.authGroupData.input_schema.user_type,
            "sessionData" in this.$store.state &&
              "session_id" in this.$store.state.sessionData
              ? this.$store.state.sessionData.session_id
              : "",
            this.userInformation.phone,
            this.getBatch(),
            "" // date of birth
          );

          const formQuery = {};
          const sessionDataFromStore = this.$store.state.sessionData || {};
          if (sessionDataFromStore.sessionId) {
            formQuery.sessionId = sessionDataFromStore.sessionId;
          } else if (this.$route.query.sessionId) {
            formQuery.sessionId = this.$route.query.sessionId;
          }

          const platformQuery =
            this.$store.state.platform || this.$route.query.platform;
          if (platformQuery) {
            formQuery.platform = platformQuery;
          }

          const popupFormId =
            sessionDataFromStore.popup_form_id ||
            this.$route.query.popup_form_id;
          if (popupFormId) {
            formQuery.popup_form_id = popupFormId;
          }

          if (this.$route.query.popup_form) {
            formQuery.popup_form = this.$route.query.popup_form;
          }

          if (this.$route.query.authGroup) {
            formQuery.authGroup = this.$route.query.authGroup;
          }

          this.$router.push({
            path: `/form/${canonicalUserId}`,
            query: formQuery,
          });
          return;
        }

        await sendSQSMessage(
          "sessionData" in this.$store.state &&
            "type" in this.$store.state.sessionData
            ? this.$store.state.sessionData.type
            : "sign-in",
          "", // deprecated sub_type
          this.$store.state.platform,
          this.$store.state.platform_id,
          canonicalUserId,
          this.auth_type.toString(),
          this.$store.state.authGroupData.name,
          this.$store.state.authGroupData.input_schema.user_type,
          "sessionData" in this.$store.state &&
            "session_id" in this.$store.state.sessionData
            ? this.$store.state.sessionData.session_id
            : "",
          this.userInformation.phone,
          this.getBatch(),
          "" // date of birth
        );

        if (this.$store.state.sessionData.session_id != null) {
          await UserAPI.postUserSessionActivity(
            canonicalUserId,
            this.$store.state.sessionData.type,
            this.$store.state.sessionData.session_id,
            this.$store.state.authGroupData.input_schema.user_type,
            this.$store.state.sessionData.session_occurrence_id
          );
        }

        await this.handleRedirectToDestination(canonicalUserId, authContext);
      } catch (error) {
        console.error("Complete phone authentication error:", error);
        this.displayOTPMessage = {
          message: "Authentication failed. Please try again.",
          status: "failure",
        };
      }
    },

    /** Start countdown timer for resend OTP */
    startResendTimer() {
      if (this.OTPInterval) {
        clearInterval(this.OTPInterval);
      }

      this.OTPInterval = setInterval(() => {
        if (this.resendOTPTimeLimit > 0) {
          this.resendOTPTimeLimit -= 1;
        } else {
          clearInterval(this.OTPInterval);
        }
      }, 1000);
    },

    /**
     * Performs authentication by validating the user and redirecting user only if valid.
     * @returns {Promise<void>} A Promise that resolves once the authentication process is complete.
     */
    async authenticate() {
      if (this.isSubmitting) return;
      this.isSubmitting = true;
      try {
        let TESTING_MODE = false;
        if (this.$store.state.authGroupData.name == "AFTesting") {
          TESTING_MODE = true;
          // authenticate all userIds as valid
          // do not send logs to afdb
        }

        let isUserValid = await validateUser(
          this.auth_type,
          this.userInformation,
          this.$store.state.authGroupData.input_schema.user_type,
          this.$store.state.authGroupData.id,
          this.$store.state.authGroupData.name,
          this.$store.state.sessionData?.session_id
        );

        if (TESTING_MODE == true) {
          isUserValid.isUserIdValid = true;
          isUserValid.isPhoneNumberValid = true; // temp
        }

        let userId = "";
        if (isUserValid.failure && !TESTING_MODE) {
          this.invalidLoginMessage =
            this.invalidLoginMessageTranslations[isUserValid.failure][
              this.locale
            ];
        } else if (
          this.auth_type.includes("ID") &&
          !isUserValid.isUserIdValid
        ) {
          this.invalidLoginMessage =
            this.invalidLoginMessageTranslations["ID"][this.locale];
        } else if (
          this.auth_type.includes("DOB") &&
          !isUserValid.isDateOfBirthValid
        ) {
          this.invalidLoginMessage =
            this.invalidLoginMessageTranslations["DOB"][this.locale];
        } else if (
          this.auth_type.includes("PH") &&
          !isUserValid.isPhoneNumberValid
        ) {
          this.invalidLoginMessage =
            this.invalidLoginMessageTranslations["PH"][this.locale];
        } else if (
          this.auth_type.includes("CODE") &&
          !isUserValid.isCodeValid
        ) {
          this.invalidLoginMessage =
            this.invalidLoginMessageTranslations["CODE"][this.locale];
        } else {
          userId = this.getEnteredUserId();
          const tokenIdentifiers = this.buildTokenIdentifiers(
            isUserValid.identifiers || {},
            userId
          );
          userId = tokenIdentifiers.user_id;
          this.syncUserInformationWithTokenIdentifiers(tokenIdentifiers);

          if ("phone" in this.userInformation) {
            this.pendingTokenIdentifiers = tokenIdentifiers;
            this.pendingSessionTokens = isUserValid.tokens;
            this.phoneVerified = true;
            this.showOTPFlow = true;
            return; // Don't proceed with normal auth - wait for OTP verification
          }

          const authContext = this.buildAuthContextForToken(tokenIdentifiers);
          this.storeSessionTokens(isUserValid.tokens);

          if (this.enable_popup) {
            if (
              this.$store.state.sessionData.session_id != null &&
              TESTING_MODE == false
            ) {
              await UserAPI.postUserSessionActivity(
                tokenIdentifiers.user_id,
                "sign-in",
                this.$store.state.sessionData.session_id,
                this.$store.state.authGroupData.input_schema.user_type,
                this.$store.state.sessionData.session_occurrence_id
              );
            }

            await sendSQSMessage(
              "sign-in",
              "", // deprecated sub_type
              this.$store.state.platform,
              this.$store.state.platform_id,
              tokenIdentifiers.user_id,
              this.auth_type.toString(),
              this.$store.state.authGroupData.name,
              this.$store.state.authGroupData.input_schema.user_type,
              "sessionData" in this.$store.state &&
                "session_id" in this.$store.state.sessionData
                ? this.$store.state.sessionData.session_id
                : "",
              "phone" in this.userInformation
                ? this.userInformation["phone"]
                : "",
              this.getBatch(),
              "date_of_birth" in this.userInformation
                ? this.userInformation["date_of_birth"]
                : ""
            );
            const formQuery = {};
            const sessionDataFromStore = this.$store.state.sessionData || {};
            if (sessionDataFromStore.sessionId) {
              formQuery.sessionId = sessionDataFromStore.sessionId;
            } else if (this.$route.query.sessionId) {
              formQuery.sessionId = this.$route.query.sessionId;
            }

            const platformQuery =
              this.$store.state.platform || this.$route.query.platform;
            if (platformQuery) {
              formQuery.platform = platformQuery;
            }

            const popupFormId =
              sessionDataFromStore.popup_form_id ||
              this.$route.query.popup_form_id;
            if (popupFormId) {
              formQuery.popup_form_id = popupFormId;
            }

            if (this.$route.query.popup_form) {
              formQuery.popup_form = this.$route.query.popup_form;
            }

            if (this.$route.query.authGroup) {
              formQuery.authGroup = this.$route.query.authGroup;
            }

            this.$router.push({
              path: `/form/${tokenIdentifiers.user_id}`,
              query: formQuery,
            });
          } else {
            if (
              this.$store.state.sessionData.session_id != null &&
              TESTING_MODE == false
            ) {
              // do not send logs for reports, gurukul, testing_mode
              await UserAPI.postUserSessionActivity(
                tokenIdentifiers.user_id,
                this.$store.state.sessionData.type,
                this.$store.state.sessionData.session_id,
                this.$store.state.authGroupData.input_schema.user_type,
                this.$store.state.sessionData.session_occurrence_id
              );
            }
            await sendSQSMessage(
              "sessionData" in this.$store.state &&
                "type" in this.$store.state.sessionData
                ? this.$store.state.sessionData.type
                : "sign-in",
              "", // deprecated sub_type
              this.$store.state.platform,
              this.$store.state.platform_id,
              tokenIdentifiers.user_id,
              this.auth_type.toString(),
              this.$store.state.authGroupData.name,
              this.$store.state.authGroupData.input_schema.user_type,
              "sessionData" in this.$store.state &&
                "session_id" in this.$store.state.sessionData
                ? this.$store.state.sessionData.session_id
                : "",
              "phone" in this.userInformation
                ? this.userInformation["phone"]
                : "",
              this.getBatch(),
              "date_of_birth" in this.userInformation
                ? this.userInformation["date_of_birth"]
                : ""
            );
            await this.handleRedirectToDestination(userId, authContext);
          }
        }
      } finally {
        this.isSubmitting = false;
      }
    },

    /**
     * Handles redirection to destination with consistent parameters
     */
    handleRedirectToDestination(userId, authContext = null) {
      return redirectToDestination(
        userId,
        this.userInformation?.display_id || null,
        this.$store.state.omrMode,
        this.$store.state.abTestId,
        this.$store.state.platform_id,
        this.$store.state.platform_link,
        this.$store.state.platform,
        this.$store.state.authGroupData.name,
        this.$store.state.sessionData &&
          this.$store.state.sessionData.meta_data &&
          this.$store.state.sessionData.meta_data.test_type,
        this.$route.query.testType,
        authContext
      );
    },

    /**
     * Redirects the user to the sign-up page with session context.
     */
    redirectToSignUp() {
      const query = { ...this.$route.query };

      // Include sessionId if available for better URL aesthetics and context
      if (this.$route.query.sessionId) {
        query.sessionId = this.$route.query.sessionId;
      }

      // Set type to signup to indicate the intended flow
      query.type = "signup";

      this.$router.push({
        name: "SignUp",
        query: query,
      });
    },
  },
};
</script>
<style>
text b {
  @apply underline;
}
</style>
