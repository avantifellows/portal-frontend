import userAPI from "@/services/API/user.js";

export function pickTokens(result) {
  return result?.access_token
    ? {
        access_token: result.access_token,
        refresh_token: result.refresh_token ?? "",
      }
    : null;
}

/** Why a check failed when it isn't about the details typed: "busy", "locked" or null. */
function failureReason(result) {
  if (result?.too_many_attempts) return "locked";
  return result?.server_error ? "busy" : null;
}

export function buildStudentVerificationParams(
  authTypes,
  userInformation,
  authGroupId,
  authGroupName,
  sessionId = null
) {
  const params = { auth_group_id: authGroupId };
  if (authGroupName) params["auth_group"] = authGroupName;
  if (sessionId) params["session_id"] = sessionId;
  if (authTypes.includes("ID"))
    params["student_id"] = userInformation["student_id"];
  if (authTypes.includes("DOB")) {
    params["date_of_birth"] = userInformation["date_of_birth"];
  }
  if (authTypes.includes("PH")) params["phone"] = userInformation["phone"];
  return params;
}

export async function validateUser(
  authTypes,
  userInformation,
  userType,
  authGroupId,
  authGroupName,
  sessionId = null
) {
  let user = {};

  user["identifiers"] = null;
  user["tokens"] = null;

  const sanitizeIdentifiers = ({
    user_id = null,
    display_id = null,
    display_id_type = null,
  }) => {
    const identifiers = {};

    const safeUserId =
      user_id !== undefined && user_id !== null && user_id !== ""
        ? String(user_id)
        : null;
    const safeDisplayId =
      display_id !== undefined && display_id !== null && display_id !== ""
        ? String(display_id)
        : null;
    const safeDisplayIdType = display_id_type || null;

    if (safeUserId) identifiers["user_id"] = safeUserId;
    if (safeDisplayId) identifiers["display_id"] = safeDisplayId;
    if (safeDisplayIdType) identifiers["display_id_type"] = safeDisplayIdType;

    return Object.keys(identifiers).length > 0 ? identifiers : null;
  };

  if (userType == "student") {
    const studentVerificationParams = buildStudentVerificationParams(
      authTypes,
      userInformation,
      authGroupId,
      authGroupName,
      sessionId
    );

    let verificationResult = await userAPI.verifyStudent(
      studentVerificationParams
    );
    user["tokens"] = pickTokens(verificationResult);
    user["failure"] = failureReason(verificationResult);

    const isValid = Boolean(verificationResult && verificationResult.is_valid);

    if (authTypes.includes("ID")) {
      user["isUserIdValid"] = isValid;
    }
    if (authTypes.includes("DOB")) {
      user["isDateOfBirthValid"] = isValid;
    }
    if (authTypes.includes("PH")) {
      user["isPhoneNumberValid"] = isValid;
    }

    if (isValid) {
      const verifiedStudentId = verificationResult.student_id ?? null;
      const verifiedApaarId = verificationResult.apaar_id ?? null;
      const canonicalUserId =
        verificationResult.user_id ??
        userInformation["user_id"] ??
        userInformation["student_id"] ??
        null;

      const typedStudentId = userInformation["student_id"] ?? null;
      const typedApaarId = userInformation["apaar_id"] ?? null;

      let displayId = null;
      let displayIdType = null;

      if (verifiedStudentId) {
        displayId = verifiedStudentId;
        displayIdType = "student_id";
      } else if (verifiedApaarId) {
        displayId = verifiedApaarId;
        displayIdType = "apaar_id";
      } else if (typedStudentId) {
        displayId = typedStudentId;
        displayIdType = "student_id";
      } else if (typedApaarId) {
        displayId = typedApaarId;
        displayIdType = "apaar_id";
      }

      const identifiers = sanitizeIdentifiers({
        user_id: canonicalUserId,
        display_id: displayId,
        display_id_type: displayIdType,
      });

      if (identifiers) {
        identifiers.student_id = verifiedStudentId;
        identifiers.apaar_id = verifiedApaarId;
        user["identifiers"] = identifiers;
      }
    }
  }

  if (userType == "candidate" && authTypes.includes("ID")) {
    const verificationResult = await userAPI.verifyCandidate({
      candidate_id: userInformation["candidate_id"],
      auth_group: authGroupName,
    });
    user["tokens"] = pickTokens(verificationResult);
    user["failure"] = failureReason(verificationResult);

    const isValid = Boolean(verificationResult && verificationResult.is_valid);
    user["isUserIdValid"] = isValid;

    if (isValid) {
      const identifiers = sanitizeIdentifiers({
        user_id:
          verificationResult.user_id ??
          userInformation["user_id"] ??
          userInformation["candidate_id"] ??
          null,
        display_id:
          verificationResult.display_id ??
          userInformation["candidate_id"] ??
          null,
        display_id_type: verificationResult.display_id_type ?? "candidate_id",
      });

      if (identifiers) {
        user["identifiers"] = identifiers;
      }
    }
  }

  if (
    userType == "teacher" &&
    (authTypes.includes("ID") || authTypes.includes("CODE"))
  ) {
    const verificationResult = await userAPI.verifyTeacher({
      teacher_id: userInformation["teacher_id"],
      auth_group: authGroupName,
    });
    user["tokens"] = pickTokens(verificationResult);
    user["failure"] = failureReason(verificationResult);

    const isValid = Boolean(verificationResult && verificationResult.is_valid);

    if (authTypes.includes("ID")) {
      user["isUserIdValid"] = isValid;
    }
    if (authTypes.includes("CODE")) {
      user["isCodeValid"] = isValid;
    }

    if (isValid) {
      const identifiers = sanitizeIdentifiers({
        user_id:
          verificationResult.user_id ??
          userInformation["user_id"] ??
          userInformation["teacher_id"] ??
          null,
        display_id:
          verificationResult.display_id ??
          userInformation["teacher_id"] ??
          null,
        display_id_type: verificationResult.display_id_type ?? "teacher_id",
      });

      if (identifiers) {
        user["identifiers"] = identifiers;
      }
    }
  }

  if (
    userType == "school" &&
    (authTypes.includes("ID") || authTypes.includes("CODE"))
  ) {
    const verificationResult = await userAPI.verifySchool({
      code: userInformation["code"] ?? userInformation["school_code"],
      auth_group: authGroupName,
    });
    user["tokens"] = pickTokens(verificationResult);
    user["failure"] = failureReason(verificationResult);

    const isValid = Boolean(verificationResult && verificationResult.is_valid);

    if (authTypes.includes("ID")) {
      user["isUserIdValid"] = isValid;
    }
    if (authTypes.includes("CODE")) {
      user["isCodeValid"] = isValid;
    }

    if (isValid) {
      const enteredSchoolCode =
        userInformation["code"] ?? userInformation["school_code"] ?? null;
      const identifiers = sanitizeIdentifiers({
        user_id:
          verificationResult.user_id ??
          userInformation["user_id"] ??
          enteredSchoolCode ??
          null,
        display_id: verificationResult.display_id ?? enteredSchoolCode ?? null,
        display_id_type: verificationResult.display_id_type ?? "school_code",
      });

      if (identifiers) {
        identifiers.school_code =
          verificationResult.school_code ?? enteredSchoolCode ?? null;
        user["identifiers"] = identifiers;
      }
    }
  }

  return user;
}
