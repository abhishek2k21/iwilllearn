package com.iwilllearn.labs.clockskew;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Lab 07: JWT clock skew (zero leeway).
 *
 * The issuer and the validator share one HS256 secret (signed by hand with
 * javax.crypto.Mac, no JWT library). POST /login issues a token that expires
 * 30s after real now. The validator clock is simulated skewed +45s ahead
 * (POST /clock/offset changes it, POST /reset restores +45s), and GET
 * /protected compares exp against that skewed clock with ZERO leeway — so a
 * freshly issued, correctly signed token is rejected as "token expired"
 * because the validator thinks it is already 45s later. See README.md /
 * FIX.md.
 */
@SpringBootApplication
@RestController
public class ClockSkewLabApplication {

    private static final String SECRET = "lab-only-shared-secret-do-not-use-in-prod";
    private static final String HEADER_JSON = "{\"alg\":\"HS256\",\"typ\":\"JWT\"}";
    private static final long TOKEN_TTL_SECONDS = 30;
    private static final long DEFAULT_OFFSET_SECONDS = 45;
    // Allowed clock skew (leeway) for token expiry checks, in seconds.
    private static final long LEEWAY_SECONDS = 0;

    private final AtomicLong offsetSeconds = new AtomicLong(DEFAULT_OFFSET_SECONDS);
    private final AtomicInteger issued = new AtomicInteger();
    private final AtomicInteger accepted = new AtomicInteger();
    private final AtomicInteger rejectedExpired = new AtomicInteger();

    public static void main(String[] args) {
        SpringApplication.run(ClockSkewLabApplication.class, args);
    }

    /** Issue a token: exp = real now + 30s, signed HS256 with the shared secret. */
    @PostMapping("/login")
    public Map<String, Object> login() {
        long iat = Instant.now().getEpochSecond();
        long exp = iat + TOKEN_TTL_SECONDS;
        String payloadJson = "{\"sub\":\"demo-user\",\"iat\":" + iat + ",\"exp\":" + exp + "}";
        String signingInput = base64Url(HEADER_JSON.getBytes(StandardCharsets.UTF_8))
                + "." + base64Url(payloadJson.getBytes(StandardCharsets.UTF_8));
        String token = signingInput + "." + sign(signingInput);
        issued.incrementAndGet();
        return Map.of("token", token, "tokenType", "Bearer",
                "expiresInSeconds", TOKEN_TTL_SECONDS, "exp", exp);
    }

    /** Validate signature, then exp against the (skewed) validator clock. */
    @GetMapping("/protected")
    public ResponseEntity<Map<String, Object>> protectedEndpoint(
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            return unauthorized("invalid token");
        }
        String[] parts = authorization.substring("Bearer ".length()).trim().split("\\.");
        if (parts.length != 3) {
            return unauthorized("invalid token");
        }
        String expectedSignature = sign(parts[0] + "." + parts[1]);
        boolean signatureOk = MessageDigest.isEqual(
                expectedSignature.getBytes(StandardCharsets.UTF_8),
                parts[2].getBytes(StandardCharsets.UTF_8));
        if (!signatureOk) {
            return unauthorized("invalid token");
        }
        long exp;
        try {
            String headerJson = new String(Base64.getUrlDecoder().decode(parts[0]), StandardCharsets.UTF_8);
            if (!headerJson.contains("\"alg\":\"HS256\"")) {
                return unauthorized("invalid token");
            }
            String payloadJson = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8);
            exp = parseExp(payloadJson);
        } catch (IllegalArgumentException e) {
            return unauthorized("invalid token");
        }
        long validatorNow = Instant.now().getEpochSecond() + offsetSeconds.get();
        // Reject if the validator clock is past exp (plus any leeway).
        if (validatorNow > exp) {
            rejectedExpired.incrementAndGet();
            return unauthorized("token expired");
        }
        accepted.incrementAndGet();
        return ResponseEntity.ok(Map.of("message", "welcome", "exp", exp, "validatorNow", validatorNow));
    }

    /** Show the simulated validator clock: its offset and leeway. */
    @GetMapping("/clock")
    public Map<String, Object> clock() {
        long realNow = Instant.now().getEpochSecond();
        return Map.of("offsetSeconds", offsetSeconds.get(), "leewaySeconds", LEEWAY_SECONDS,
                "realNow", realNow, "validatorNow", realNow + offsetSeconds.get());
    }

    /** Set the simulated validator clock offset, e.g. POST /clock/offset?seconds=45. */
    @PostMapping("/clock/offset")
    public Map<String, Object> setOffset(@RequestParam long seconds) {
        offsetSeconds.set(seconds);
        return Map.of("offsetSeconds", offsetSeconds.get(), "leewaySeconds", LEEWAY_SECONDS);
    }

    @GetMapping("/stats")
    public Map<String, Object> stats() {
        return Map.of("issued", issued.get(), "accepted", accepted.get(),
                "rejectedExpired", rejectedExpired.get());
    }

    @PostMapping("/reset")
    public Map<String, Object> reset() {
        offsetSeconds.set(DEFAULT_OFFSET_SECONDS);
        issued.set(0);
        accepted.set(0);
        rejectedExpired.set(0);
        return Map.of("offsetSeconds", DEFAULT_OFFSET_SECONDS, "issued", 0,
                "accepted", 0, "rejectedExpired", 0);
    }

    private static ResponseEntity<Map<String, Object>> unauthorized(String error) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", error));
    }

    /** HS256 signature: HMAC-SHA256 over the signing input, Base64url-encoded. */
    private static String sign(String signingInput) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return base64Url(mac.doFinal(signingInput.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("HS256 signing failed", e);
        }
    }

    private static String base64Url(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /** Read the numeric "exp" claim out of the payload JSON. */
    private static long parseExp(String payloadJson) {
        String key = "\"exp\":";
        int start = payloadJson.indexOf(key);
        if (start < 0) {
            throw new IllegalArgumentException("no exp claim");
        }
        int i = start + key.length();
        int j = i;
        if (j < payloadJson.length() && payloadJson.charAt(j) == '-') {
            j++;
        }
        while (j < payloadJson.length() && Character.isDigit(payloadJson.charAt(j))) {
            j++;
        }
        if (j == i) {
            throw new IllegalArgumentException("exp is not a number");
        }
        return Long.parseLong(payloadJson.substring(i, j));
    }
}
