package com.iwilllearn.api.auth;

import com.iwilllearn.api.domain.AuthProvider;
import com.iwilllearn.api.domain.OAuthAccount;
import com.iwilllearn.api.domain.User;
import com.iwilllearn.api.repository.OAuthAccountRepository;
import com.iwilllearn.api.repository.UserRepository;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/**
 * Upserts the local {@link User} + {@link OAuthAccount} for a successful
 * GitHub/Google login.
 *
 * <p>Provider attribute shapes:
 * <ul>
 *   <li>GitHub ({@code GET /user}): {@code id} (number), {@code login},
 *       {@code name}, {@code email} (only the public email; null when the
 *       user keeps it private), {@code avatar_url}.</li>
 *   <li>Google (OIDC userinfo): {@code sub}, {@code email},
 *       {@code email_verified}, {@code name}, {@code picture}.</li>
 * </ul>
 *
 * <p>Resolution order: (1) known (provider, providerUserId) → its user;
 * (2) existing user with the provider email → link the identity to it;
 * (3) create a new OAuth-only user (passwordHash null, role USER).
 *
 * <p>Linking safety: step (2) trusts the provider email. Google's is only
 * trusted when {@code email_verified} is not explicitly false; GitHub's
 * public profile email is a verified address on the account. If Google
 * reports an unverified email that collides with an existing account,
 * login is refused rather than handing that account to whoever registered
 * the address at Google.
 *
 * <p>GitHub private email: {@code email} arrives null even with the
 * {@code user:email} scope (Spring only calls {@code /user}, not
 * {@code /user/emails}). We then store GitHub's own noreply address
 * ({@code <id>+<login>@users.noreply.github.com}) as the account email so
 * the NOT NULL/unique constraints hold and the identity stays stable;
 * oauth_accounts.email keeps the real value (null). Follow-up if real
 * emails matter: call {@code GET /user/emails} with the authorized client
 * and pick the primary+verified address.
 */
@Service
public class OAuthUserService {

    private final UserRepository userRepository;
    private final OAuthAccountRepository oauthAccountRepository;

    public OAuthUserService(UserRepository userRepository,
                            OAuthAccountRepository oauthAccountRepository) {
        this.userRepository = userRepository;
        this.oauthAccountRepository = oauthAccountRepository;
    }

    @Transactional
    public User upsert(String registrationId, OAuth2User oauth2User) {
        AuthProvider provider = switch (registrationId.toLowerCase(Locale.ROOT)) {
            case "github" -> AuthProvider.GITHUB;
            case "google" -> AuthProvider.GOOGLE;
            default -> throw failure("Unsupported OAuth2 provider: " + registrationId);
        };
        Map<String, Object> attributes = oauth2User.getAttributes();

        String providerUserId = providerUserId(provider, attributes);
        String providerEmail = stringAttribute(attributes, "email");
        String displayName = firstNonBlank(
                stringAttribute(attributes, "name"),
                stringAttribute(attributes, "login"));
        String avatarUrl = firstNonBlank(
                stringAttribute(attributes, "avatar_url"),
                stringAttribute(attributes, "picture"));

        Optional<OAuthAccount> existing =
                oauthAccountRepository.findByProviderAndProviderUserId(provider, providerUserId);
        if (existing.isPresent()) {
            OAuthAccount account = existing.get();
            if (providerEmail != null) {
                account.setEmail(providerEmail.toLowerCase(Locale.ROOT));
            }
            User user = account.getUser();
            refreshProfile(user, displayName, avatarUrl);
            requireEnabled(user);
            return user;
        }

        String accountEmail = resolveAccountEmail(provider, providerUserId, attributes, providerEmail);
        User user = userRepository.findByEmailIgnoreCase(accountEmail)
                .map(found -> {
                    if (provider == AuthProvider.GOOGLE && emailExplicitlyUnverified(attributes)) {
                        throw failure("Google email is not verified; cannot link to existing account");
                    }
                    return found;
                })
                .orElseGet(() -> userRepository.save(new User(
                        accountEmail,
                        displayName != null ? displayName : localPart(accountEmail),
                        null)));
        refreshProfile(user, displayName, avatarUrl);
        requireEnabled(user);

        oauthAccountRepository.save(new OAuthAccount(
                user, provider, providerUserId,
                providerEmail != null ? providerEmail.toLowerCase(Locale.ROOT) : null));
        return user;
    }

    private String providerUserId(AuthProvider provider, Map<String, Object> attributes) {
        Object raw = provider == AuthProvider.GOOGLE
                ? attributes.get("sub")
                : attributes.get("id");
        if (raw == null) {
            raw = attributes.get("sub");
        }
        if (raw == null || raw.toString().isBlank()) {
            throw failure("OAuth2 provider did not return a user id");
        }
        return raw.toString();
    }

    private String resolveAccountEmail(AuthProvider provider, String providerUserId,
                                       Map<String, Object> attributes, String providerEmail) {
        if (providerEmail != null && !providerEmail.isBlank()) {
            return providerEmail.trim().toLowerCase(Locale.ROOT);
        }
        if (provider == AuthProvider.GITHUB) {
            String login = stringAttribute(attributes, "login");
            if (login != null && !login.isBlank()) {
                return providerUserId + "+" + login.trim().toLowerCase(Locale.ROOT)
                        + "@users.noreply.github.com";
            }
        }
        throw failure("OAuth2 provider did not share an email address");
    }

    /** Fill in / update profile fields from the provider; never blank them out. */
    private void refreshProfile(User user, String displayName, String avatarUrl) {
        if (displayName != null && !displayName.isBlank()) {
            user.setDisplayName(displayName.trim());
        }
        if (avatarUrl != null && !avatarUrl.isBlank()) {
            user.setAvatarUrl(avatarUrl.trim());
        }
    }

    private void requireEnabled(User user) {
        if (!user.isEnabled()) {
            throw failure("This account is disabled");
        }
    }

    private boolean emailExplicitlyUnverified(Map<String, Object> attributes) {
        Object verified = attributes.get("email_verified");
        return Boolean.FALSE.equals(verified) || "false".equalsIgnoreCase(String.valueOf(verified));
    }

    private String stringAttribute(Map<String, Object> attributes, String name) {
        Object value = attributes.get(name);
        return value != null ? value.toString() : null;
    }

    private String firstNonBlank(String first, String second) {
        if (first != null && !first.isBlank()) {
            return first;
        }
        return second != null && !second.isBlank() ? second : null;
    }

    private String localPart(String email) {
        int at = email.indexOf('@');
        return at > 0 ? email.substring(0, at) : email;
    }

    private OAuth2AuthenticationException failure(String description) {
        return new OAuth2AuthenticationException(new OAuth2Error("oauth_user_upsert_failed"), description);
    }
}
